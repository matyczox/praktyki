namespace Aplikacja.DTOs
{
    public class QuestionDto
    {
        public int Id { get; set; }
        public string Text { get; set; } = string.Empty;
        public int Order { get; set; }
        public string QuestionType { get; set; } = string.Empty;
        public bool IsRequired { get; set; } = true;
        
        // DODANE POLE:
        public string? CorrectAnswer { get; set; }

        // Wszystkie opcjonalne parametry w jednym miejscu
        public int? MaxLength { get; set; }
        public double? MinValue { get; set; }
        public double? MaxValue { get; set; }

        public int PageId { get; set; }
    }

    public class PageDto
    {
        public int Id { get; set; }
        public string Title { get; set; } = string.Empty;
        public int Order { get; set; }
        public int SurveyId { get; set; }

        public ICollection<QuestionDto> Questions { get; set; } = new List<QuestionDto>();
    }

    public class SurveyUpdateDto
    {
        public int Id { get; set; }
        public string Title { get; set; } = string.Empty;
        public string Description { get; set; } = string.Empty;

        public ICollection<PageDto> Pages { get; set; } = new List<PageDto>();
    }
}