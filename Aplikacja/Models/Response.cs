using System.ComponentModel.DataAnnotations;

namespace Aplikacja.Models
{
    //encja:Odpowiedz na pojedyncze pytanie.
    public class Response
    {
        public int Id { get; set; }
        //klucze obce: Łączy odpowiedź z wypełnieniem i pytaniem
        public int AnswerId { get; set; }
        public Answer Answer { get; set; } = null!;

        public int QuestionId { get; set; }
        public Question Question { get; set; } = null!;
        //wartość zawsze jako string(np. "123","true")
        public string Value { get; set; } = string.Empty;
    }
}