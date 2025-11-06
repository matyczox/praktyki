namespace Aplikacja.Models
{
    //encja: Całe wypełnienie jednej ankiety
    public class Answer
    {
        public int Id { get; set; }
        public int SurveyId { get; set; }
        public Survey Survey { get; set; } = null!;

        public DateTime SubmissionDate { get; set; } = DateTime.Now;
        // Relacja 1 do Wiele: Wypełnienie zawiera wiele szczegółowych odpowiedzi (Responses)
        public ICollection<Response> Responses { get; set; } = new List<Response>();
        
    }
}