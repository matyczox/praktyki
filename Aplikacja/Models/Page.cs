using System.ComponentModel.DataAnnotations;
using System.Collections.Generic;

namespace Aplikacja.Models
{
    //encja: strona grupuje pytania w logiczne sekcje
    public class Page
    {
        public int Id { get; set; }
        
        [MaxLength(100)]
        public string Title { get; set; } = string.Empty;
        
        // --- KLUCZOWA POPRAWKA: Dodanie Order ---
        public int Order { get; set; }
        // ----------------------------------------
        
        //klucz Obcy Łączy stronę z ankietą
        public int SurveyId { get; set; }
        public Survey Survey { get; set; } = null!;
        
        public ICollection<Question> Questions { get; set; } = new List<Question>();
    }
}