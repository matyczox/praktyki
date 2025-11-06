using Microsoft.EntityFrameworkCore;
using Aplikacja.Models;

namespace Aplikacja.Data
{
    // Kontekst bazy danych, zarządza połączeniem i encjami.
    public class ApiDbContext : DbContext
    {
        public ApiDbContext(DbContextOptions<ApiDbContext> options)
            : base(options)
        {
        }

        // Tabele w bazie danych
        public DbSet<Survey> Surveys { get; set; } = null!;
        public DbSet<Page> Pages { get; set; } = null!;
        public DbSet<Question> Questions { get; set; } = null!; 
        public DbSet<Answer> Answers { get; set; } = null!;
        public DbSet<Response> Responses { get; set; } = null!;

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            // Konfiguracja TPH dla dziedziczenia pytań:
            modelBuilder.Entity<Question>()
                .HasDiscriminator<string>("QuestionType")
                .HasValue<TextQuestion>("Text")
                .HasValue<NumericQuestion>("Numeric")
                .HasValue<BooleanQuestion>("Boolean");

            base.OnModelCreating(modelBuilder);
        }
    }
}