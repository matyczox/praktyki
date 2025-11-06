using System.ComponentModel.DataAnnotations;
using Aplikacja.Models;
namespace Aplikacja.DTOs
{
    //DTO do tworzenia (POST) całej ankiety
    public class SurveyCreateDto
    {
        [Required]
        [MaxLength(250)]
        public string Title { get; set; } = string.Empty;
        public string Description { get; set; } = string.Empty;
        public List<PageCreateDto> Pages { get; set; } = new List<PageCreateDto>();
    }
    public class PageCreateDto
    {
        [Required]
        [MaxLength(100)]
        public string Title { get; set; } = string.Empty;
        public int Order { get; set; }
        public List<QuestionCreateDto> Questions { get; set; } = new List<QuestionCreateDto>();
    }
    public class QuestionCreateDto
    {
        [Required]
        public string Text { get; set; } = string.Empty;
        public int Order { get; set; }
        [Required]
        public string QuestionType { get; set; } = "Text"; 
        
        // DODANE POLE:
        public string? CorrectAnswer { get; set; }
        
        //pola opcjonalne dla konkretnych typów
        public int? MaxLength { get; set; }
        public double? MinValue { get; set; }
        public double? MaxValue{ get; set; }
    }
}