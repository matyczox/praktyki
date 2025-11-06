using System.ComponentModel.DataAnnotations;

namespace Aplikacja.Models // KLUCZOWA LINIA: Upewnij się, że nazwa przestrzeni jest poprawna!
{
    // Główna encja: Ankieta.
    public class Survey
    {
        public int Id { get; set; }
        
        [MaxLength(250)]
        public string Title { get; set; } = string.Empty;
        
        public string Description { get; set; } = string.Empty;

        // Relacje 1 do Wiele
        public ICollection<Page> Pages { get; set; } = new List<Page>();
        public ICollection<Answer> Answers { get; set; } = new List<Answer>();
    }
}