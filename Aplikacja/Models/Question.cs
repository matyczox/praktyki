using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using System.Text.Json.Serialization;

namespace Aplikacja.Models
{
    // Klasa Bazowa dla Pytań.
    public abstract class Question
    {
        public int Id { get; set; }
        public string Text { get; set; } = string.Empty;
        public int Order { get; set; }
        
        [JsonIgnore] 
        public bool IsRequired { get; set; } = true; 

        // DODANE POLE:
        public string? CorrectAnswer { get; set; }

        public int PageId { get; set; }
        [JsonIgnore]
        public Page Page { get; set; } = null!;
        
        [NotMapped] 
        public string QuestionType { get; set; } = string.Empty; 

        [JsonIgnore]
        public ICollection<Response> Responses { get; set; } = new List<Response>();
    }

    // 1. Pytanie tekstowe
    public class TextQuestion : Question
    {
        public TextQuestion() { QuestionType = "Text"; }
        public int MaxLength { get; set; } = 250;
    }

    // 2. Pytanie liczbowe
    public class NumericQuestion : Question
    {
        public NumericQuestion() { QuestionType = "Numeric"; }
        public double? MinValue { get; set; } 
        public double? MaxValue { get; set; } 
    }

    // 3. Pytanie logiczne TAK/NIE
    public class BooleanQuestion : Question
    {
        public BooleanQuestion() { QuestionType = "Boolean"; }
    }
}