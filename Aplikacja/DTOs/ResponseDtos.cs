using System.ComponentModel.DataAnnotations;

namespace Aplikacja.DTOs
{
    // DTO do przesłania pojedynczej odpowiedzi
    public class ResponseDto
    {
        [Required]
        public int QuestionId { get; set; }
        
        public string? Value { get; set; }
    }

    // DTO do zwracania zbiorczych wyników dla frontendu
    public class QuestionResultDto
    {
        public int QuestionId { get; set; }
        public string QuestionText { get; set; } = string.Empty;
        public string QuestionType { get; set; } = string.Empty;
        public string? CorrectAnswer { get; set; }
        public List<string> Responses { get; set; } = new List<string>();
    }
}