using Aplikacja.Data;
using Aplikacja.Models;
using Aplikacja.DTOs;
using Microsoft.EntityFrameworkCore;
using System.Globalization;
using System.Text.Json;
using System.Text.Json.Serialization; 
using Microsoft.AspNetCore.Mvc; 
using System.Diagnostics;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddOpenApi();

// =================================================================
// POPRAWIONA KONFIGURACJA JSON (ROZWIĄZANIE PROBLEMU CYKLI)
// =================================================================
builder.Services.AddControllers(); 
        
// --- POPRAWNA KONFIGURACJA CYKLI JSON DLA MINIMAL API ---
builder.Services.Configure<Microsoft.AspNetCore.Http.Json.JsonOptions>(options =>
{
    options.SerializerOptions.ReferenceHandler = ReferenceHandler.IgnoreCycles;
});
// --------------------------------------------------------

// --- KONFIGURACJA CORS ---
builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
    {
        policy.WithOrigins("http://localhost:4200", "http://127.0.0.1:4200") 
              .AllowAnyHeader()
              .AllowAnyMethod(); 
    });
});

// --- KONFIGURACJA BAZY DANYCH (SQLite) ---
var connectionString = builder.Configuration.GetConnectionString("DefaultConnection") ?? "Data Source=appdata.db";
builder.Services.AddDbContext<ApiDbContext>(options =>
    options.UseSqlite(connectionString)
);

var app = builder.Build();

// Upewnij się, że baza danych jest utworzona i zmigrowana
using (var scope = app.Services.CreateScope())
{
    var context = scope.ServiceProvider.GetRequiredService<ApiDbContext>();
    context.Database.Migrate(); 
}

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseHttpsRedirection();
app.UseCors(); 
app.MapControllers(); 

// ----------------------------------------------------
// GRUPA 1: ZARZĄDZANIE ANKIETAMI (SURVEYS CRUD)
// ----------------------------------------------------
var surveyApi = app.MapGroup("/api/surveys");


// GET /api/surveys - Lista wszystkich ankiet (Z PEŁNYMI DANYMI)
surveyApi.MapGet("/", async (ApiDbContext db) => 
{
    return await db.Surveys
        .Include(s => s.Pages)
            .ThenInclude(p => p.Questions)
        .OrderBy(s => s.Id) 
        .ToListAsync();
});

// GET /api/surveys/{id} - Pełna definicja ankiety
surveyApi.MapGet("/{id}", async (int id, ApiDbContext db) => 
{
    var survey = await db.Surveys
        .Include(s => s.Pages)
            .ThenInclude(p => p.Questions.OrderBy(q => q.Order))
        .FirstOrDefaultAsync(s => s.Id == id);
    
    return survey is null ? Results.NotFound() : Results.Ok(survey);
});

// POST /api/surveys - Tworzenie nowej ankiety
surveyApi.MapPost("/", async (SurveyCreateDto dto, ApiDbContext db) =>
{
    if (string.IsNullOrEmpty(dto.Title) || dto.Pages == null || !dto.Pages.Any() || dto.Pages.Any(p => p.Questions == null || !p.Questions.Any()))
    {
        return Results.BadRequest("Ankieta musi mieć tytuł, strony i pytania.");
    }
    
    var newSurvey = new Survey
    {
        Title = dto.Title,
        Description = dto.Description,
        Pages = dto.Pages.Select(pDto => new Page
        {
            Title = pDto.Title,
            Order = pDto.Order, 
            Questions = pDto.Questions.Select(qDto =>
            {
                Question newQuestion;
                switch (qDto.QuestionType.ToLower()) 
                {
                    case "text":
                        newQuestion = new TextQuestion { MaxLength = qDto.MaxLength ?? 250 };
                        break;
                    case "numeric":
                        newQuestion = new NumericQuestion { MinValue = qDto.MinValue, MaxValue = qDto.MaxValue };
                        break;
                    case "boolean":
                        newQuestion = new BooleanQuestion();
                        break;
                    default:
                        throw new ArgumentException($"Nieznany typ pytania: {qDto.QuestionType}");
                }

                newQuestion.Text = qDto.Text;
                newQuestion.Order = qDto.Order;
                newQuestion.IsRequired = true; 
                newQuestion.CorrectAnswer = qDto.CorrectAnswer;
                return newQuestion;
            }).ToList()
        }).ToList()
    };
    
    db.Surveys.Add(newSurvey);
    await db.SaveChangesAsync();

    var createdSurvey = await db.Surveys
        .Include(s => s.Pages)
            .ThenInclude(p => p.Questions)
        .FirstOrDefaultAsync(s => s.Id == newSurvey.Id);

    return Results.Created($"/api/surveys/{createdSurvey!.Id}", createdSurvey);
});

// PUT /api/surveys/{id} - Aktualizacja istniejącej ankiety
surveyApi.MapPut("/{id}", async (int id, [FromBody] SurveyUpdateDto updatedSurveyDto, ApiDbContext db) =>
{
    if (id != updatedSurveyDto.Id)
    {
        return Results.BadRequest(new { message = "ID w ścieżce różni się od ID w danych ankiety." });
    }

    var existingSurvey = await db.Surveys
        .Include(s => s.Pages)
            .ThenInclude(p => p.Questions) 
        .FirstOrDefaultAsync(s => s.Id == id);

    if (existingSurvey == null) 
    {
        return Results.NotFound();
    }

    existingSurvey.Title = updatedSurveyDto.Title;
    existingSurvey.Description = updatedSurveyDto.Description;
    
    var pagesToRemove = existingSurvey.Pages
        .Where(p => !updatedSurveyDto.Pages.Any(np => np.Id == p.Id))
        .ToList();
    db.Pages.RemoveRange(pagesToRemove);

    foreach (var updatedPageDto in updatedSurveyDto.Pages)
    {
        var existingPage = existingSurvey.Pages
            .FirstOrDefault(p => p.Id == updatedPageDto.Id);

        if (existingPage != null)
        {
            existingPage.Title = updatedPageDto.Title;
            existingPage.Order = updatedPageDto.Order; 
            
            var questionsToRemove = existingPage.Questions
                .Where(q => !updatedPageDto.Questions.Any(nq => nq.Id == q.Id))
                .ToList();
            db.Questions.RemoveRange(questionsToRemove);

            foreach (var updatedQuestionDto in updatedPageDto.Questions)
            {
                var existingQuestion = existingPage.Questions
                    .FirstOrDefault(q => q.Id == updatedQuestionDto.Id);

                if (existingQuestion != null)
                {
                    UpdateExistingQuestion(existingQuestion, updatedQuestionDto);
                }
                else
                {
                    var newQuestion = CreateQuestionFromDto(updatedQuestionDto);
                    newQuestion.PageId = existingPage.Id; 
                    existingPage.Questions.Add(newQuestion);
                }
            }
        }
        else
        {
            var newPage = new Page
            {
                Title = updatedPageDto.Title,
                Order = updatedPageDto.Order,
                Questions = updatedPageDto.Questions.Select(CreateQuestionFromDto).ToList()
            };
            existingSurvey.Pages.Add(newPage);
        }
    }

    try
    {
        await db.SaveChangesAsync();
    }
    catch (Exception ex)
    {
        Debug.WriteLine($"BŁĄD ZAPISU: {ex.Message}");
        return Results.Json(new { message = "Błąd zapisu danych ankiety na serwerze.", details = ex.Message }, statusCode: 500);
    }
    
    var refreshedSurvey = await db.Surveys
        .Include(s => s.Pages)
            .ThenInclude(p => p.Questions) 
        .FirstOrDefaultAsync(s => s.Id == id);
    
    return Results.Ok(refreshedSurvey);
});


// DELETE /api/surveys/{id} - Usuwanie ankiety
surveyApi.MapDelete("/{id}", async (int id, ApiDbContext db) =>
{
    var survey = await db.Surveys.FindAsync(id);
    if (survey is null) return Results.Ok();
    db.Surveys.Remove(survey);
    await db.SaveChangesAsync();
    return Results.Ok();
});

// ----------------------------------------------------
// GRUPA 2: WYPEŁNIANIE ANKIET (ANSWERS)
// ----------------------------------------------------
var answerApi = app.MapGroup("/api/answers");

// POST /api/answers/{surveyId}
answerApi.MapPost("/{surveyId}", async (int surveyId, List<ResponseDto> responses, ApiDbContext db) =>
{
    var survey = await db.Surveys
                        .Include(s => s.Pages)
                        .ThenInclude(p => p.Questions)
                        .FirstOrDefaultAsync(s => s.Id == surveyId);

    if (survey is null) return Results.NotFound("Ankieta nie istnieje.");
    
    var allQuestions = survey.Pages.SelectMany(p => p.Questions);
    var allQuestionIds = allQuestions.Select(q => q.Id).ToHashSet();
    var questionMap = allQuestions.ToDictionary(q => q.Id, q => q);

    var receivedQuestionIds = responses.Select(r => r.QuestionId).ToHashSet();
    var missingQuestions = allQuestionIds.Except(receivedQuestionIds);
    if (missingQuestions.Any())
    {
        return Results.BadRequest($"Brakuje odpowiedzi na następujące pytania ID: {string.Join(", ", missingQuestions)}. Wszystkie pytania są obowiązkowe.");
    }

    var validationErrors = new List<string>();
    foreach (var response in responses)
    {
        if (!questionMap.ContainsKey(response.QuestionId))
        {
             validationErrors.Add($"Nieznane ID pytania: {response.QuestionId}.");
             continue;
        }
        var question = questionMap[response.QuestionId]; 
        if (string.IsNullOrWhiteSpace(response.Value))
        {
             validationErrors.Add($"Odpowiedź na pytanie ID {question.Id} nie może być pusta.");
             continue;
        }

        // =================================================================
        // POPRAWKA: Przywrócenie bloku walidacji
        // =================================================================
        switch (question)
        {
            case TextQuestion textQ:
                if (response.Value.Length > textQ.MaxLength)
                {
                    validationErrors.Add($"Odpowiedź na pytanie ID {textQ.Id} jest zbyt długa (Max: {textQ.MaxLength} znaków).");
                }
                break;
            case NumericQuestion numericQ:
                if (!double.TryParse(response.Value, NumberStyles.Float, CultureInfo.InvariantCulture, out double numValue))
                {
                    validationErrors.Add($"Odpowiedź na pytanie ID {numericQ.Id} nie jest poprawną wartością liczbową.");
                }
                else
                {
                    if (numericQ.MinValue.HasValue && numValue < numericQ.MinValue.Value)
                    {
                        validationErrors.Add($"Wartość ({numValue}) dla pytania ID {numericQ.Id} jest niższa niż minimum ({numericQ.MinValue.Value}).");
                    }
                    if (numericQ.MaxValue.HasValue && numValue > numericQ.MaxValue.Value)
                    {
                        validationErrors.Add($"Wartość ({numValue}) dla pytania ID {numericQ.Id} jest wyższa niż maksimum ({numericQ.MaxValue.Value}).");
                    }
                }
                break;
            case BooleanQuestion booleanQ:
                if (!bool.TryParse(response.Value, out _))
                {
                    validationErrors.Add($"Odpowiedź na pytanie ID {booleanQ.Id} musi być 'true' lub 'false'.");
                }
                break;
        }
        // =================================================================
        // Koniec poprawki
        // =================================================================
    }
    if (validationErrors.Any()) return Results.BadRequest(validationErrors);

    var newAnswer = new Answer
    {
        SurveyId = surveyId,
        Responses = responses.Select(rDto => new Response
        {
            QuestionId = rDto.QuestionId,
            Value = rDto.Value!
        }).ToList()
    };
    db.Answers.Add(newAnswer);
    await db.SaveChangesAsync();
    return Results.Created($"/api/answers/{newAnswer.Id}", new { AnswerId = newAnswer.Id, Message = "Ankieta wypełniona pomyślnie." });
});

// ----------------------------------------------------
// GRUPA 3: PODGLĄD WYNIKÓW (RESULTS)
// ----------------------------------------------------

// GET /api/answers/results/{surveyId}
answerApi.MapGet("/results/{surveyId}", async (int surveyId, ApiDbContext db) =>
{
    var survey = await db.Surveys
                        .Include(s => s.Pages)
                        .ThenInclude(p => p.Questions)
                        .FirstOrDefaultAsync(s => s.Id == surveyId);

    if (survey is null) return Results.NotFound("Ankieta nie istnieje.");
    
    var allResponses = await db.Responses
        .Where(r => r.Answer.SurveyId == surveyId)
        .Select(r => new { r.QuestionId, r.Value })
        .ToListAsync();

    var groupedResponses = allResponses
        .GroupBy(r => r.QuestionId)
        .ToDictionary(g => g.Key, g => g.Select(r => r.Value).ToList());

    var results = survey.Pages
        .SelectMany(p => p.Questions)
        .OrderBy(q => q.PageId).ThenBy(q => q.Order)
        .Select(q => new QuestionResultDto
        {
            QuestionId = q.Id,
            QuestionText = q.Text,
            QuestionType = q.QuestionType,
            CorrectAnswer = q.CorrectAnswer,
            Responses = groupedResponses.GetValueOrDefault(q.Id) ?? new List<string>()
        })
        .ToList();

    return Results.Ok(results);
});


app.Run();


// =================================================================
// FUNKCJE POMOCNICZE DLA MAPOWANIA DTO
// =================================================================

Question CreateQuestionFromDto(QuestionDto dto)
{
    Question newQuestion;
    switch (dto.QuestionType)
    {
        case "Text":
            newQuestion = new TextQuestion { MaxLength = dto.MaxLength ?? 250 };
            break;
        case "Numeric":
            newQuestion = new NumericQuestion { MinValue = dto.MinValue, MaxValue = dto.MaxValue };
            break;
        case "Boolean":
            newQuestion = new BooleanQuestion();
            break;
        default:
            throw new ArgumentException($"Nieznany typ pytania: {dto.QuestionType}");
    }
    
    newQuestion.Text = dto.Text;
    newQuestion.Order = dto.Order;
    newQuestion.IsRequired = dto.IsRequired; 
    newQuestion.CorrectAnswer = dto.CorrectAnswer;
    
    return newQuestion;
}

void UpdateExistingQuestion(Question existingQuestion, QuestionDto dto)
{
    existingQuestion.Text = dto.Text;
    existingQuestion.Order = dto.Order;
    existingQuestion.IsRequired = dto.IsRequired;
    existingQuestion.CorrectAnswer = dto.CorrectAnswer;

    if (existingQuestion.QuestionType != dto.QuestionType)
    {
        throw new InvalidOperationException($"Typ pytania o ID {existingQuestion.Id} zmieniono z {existingQuestion.QuestionType} na {dto.QuestionType}. Zmiana typu jest zabroniona.");
    }

    if (existingQuestion is TextQuestion textQ)
    {
        textQ.MaxLength = dto.MaxLength ?? 250;
    }
    else if (existingQuestion is NumericQuestion numericQ)
    {
        numericQ.MinValue = dto.MinValue;
        numericQ.MaxValue = dto.MaxValue;
    }
}