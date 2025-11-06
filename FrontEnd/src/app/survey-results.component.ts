import { Component, inject, Input, Output, EventEmitter, OnInit, signal }from '@angular/core';
import { CommonModule } from '@angular/common';
// Importujemy 'number' pipe do formatowania procentów
import { SurveyService, QuestionResultDto, Survey } from './survey.service'; 
import { finalize } from 'rxjs';

@Component({
  selector: 'app-survey-results',
  standalone: true,
  imports: [CommonModule], // 'number' pipe jest częścią CommonModule
  template: `
    <div class="results-container card">
      <h2>Wyniki dla: {{ survey.title }}</h2>
      <p>{{ survey.description }}</p>

      @if (isLoading()) {
        <div class="message loading-message">Ładowanie wyników...</div>
      } @else if (results().length === 0) {
        <div class="message empty-message">Ta ankieta nie ma jeszcze żadnych odpowiedzi.</div>
      } @else {
        <div class="results-list">
          @for (result of results(); track result.questionId) {
            <div class="question-result-item">
              
              <h4>{{ result.questionText }} <span class="question-type">({{ result.questionType }})</span></h4>
              
              @if (result.correctAnswer) {
                <p class="correct-answer">
                  Poprawna odpowiedź: <strong>{{ result.correctAnswer }}</strong>
                </p>
              } @else {
                <p class="no-correct-answer">Nie zdefiniowano poprawnej odpowiedzi.</p>
              }

              @if (result.responses.length > 0) {
                <div class="summary-stats">
                  <div class="stat-card total">
                    <span class="stat-value">{{ result.responses.length }}</span>
                    <span class="stat-label">Łącznie odpowiedzi</span>
                  </div>
                  @if (result.correctAnswer) {
                    <div class="stat-card correct">
                      <span class="stat-value">{{ getCorrectCount(result) }}</span>
                      <span class="stat-label">Poprawnych</span>
                    </div>
                    <div class="stat-card percentage">
                      <span class="stat-value">{{ (getCorrectCount(result) / result.responses.length * 100) | number:'1.0-0' }}%</span>
                      <span class="stat-label">Skuteczność</span>
                    </div>
                  }
                </div>
              }

              @if (result.responses.length > 0) {
                <h5>Wszystkie odpowiedzi:</h5>
                <ul>
                  @for (response of result.responses; track $index) {
                    <li [class.correct]="result.correctAnswer && isCorrect(result, response)"
                        [class.incorrect]="result.correctAnswer && !isCorrect(result, response)">
                      
                      <span class="response-text">{{ response }}</span>
                      
                      @if (result.correctAnswer && isCorrect(result, response)) {
                        <span class="status-badge correct-badge">✔ Poprawna</span>
                      } @else if (result.correctAnswer) {
                        <span class="status-badge incorrect-badge">✖ Błędna</span>
                      }
                    </li>
                  }
                </ul>
              } @else {
                <p class="no-responses">Brak odpowiedzi na to pytanie.</p>
              }
            </div>
          }
        </div>
      }

      <div class="results-actions">
        <button type="button" (click)="close.emit()" class="button button-secondary">
          Wróć do listy
        </button>
      </div>
    </div>
  `,
  // =================================================================
  // NOWE, LEPSZE STYLE
  // =================================================================
  styles: [`
    :host { 
      --correct-color: #28a745; 
      --incorrect-color: #dc3545;
      --primary-color: #007aff;
      --grey-bg: #f8f9fa;
      --grey-border: #dee2e6;
    }
    
    /* --- Podstawowe Bloki --- */
    .card { background: #ffffff; border: none; border-radius: 12px; padding: 1.5rem 2rem; margin-bottom: 2rem; box-shadow: 0 4px 12px rgba(0,0,0,0.05); }
    h2, h4, h5 { font-weight: 600; color: #222; }
    h2 { font-size: 1.8rem; margin-bottom: 0.5rem; }
    h4 { font-size: 1.2rem; margin-bottom: 0.75rem; }
    h5 { font-size: 1rem; color: #444; margin-top: 1.5rem; }
    p { line-height: 1.6; margin-top: 0; }
    
    .results-list { margin-top: 2rem; }
    .question-result-item { 
      border-bottom: 1px solid #e9ecef; 
      padding-bottom: 1.5rem; 
      margin-bottom: 1.5rem; 
    }
    .question-result-item:last-child { border-bottom: none; margin-bottom: 0; }
    .question-type { font-size: 0.9em; color: #555; font-weight: 500; background-color: #f0f0f0; padding: 2px 6px; border-radius: 4px; }
    
    /* --- Sekcja 1: Poprawna Odpowiedź --- */
    .correct-answer, .no-correct-answer {
      font-size: 0.95em;
      padding: 10px 14px;
      border-radius: 8px;
      margin-top: 10px;
      display: inline-block;
    }
    .correct-answer {
      background-color: #eaf6ec;
      border: 1px solid var(--correct-color);
      font-weight: 500;
    }
    .correct-answer strong {
      font-weight: 700;
      color: #217336;
    }
    .no-correct-answer {
      background-color: var(--grey-bg);
      border: 1px solid var(--grey-border);
      font-style: italic;
    }

    /* --- Sekcja 2: Karty Statystyk (NOWE) --- */
    .summary-stats {
      display: flex;
      flex-wrap: wrap; /* Zawijanie na mniejszych ekranach */
      gap: 1rem;
      margin-top: 1.5rem;
    }
    .stat-card {
      background-color: var(--grey-bg);
      border: 1px solid var(--grey-border);
      border-radius: 8px;
      padding: 1rem;
      flex: 1; /* Równy podział */
      min-width: 120px; /* Minimalna szerokość */
      text-align: center;
      box-shadow: 0 2px 4px rgba(0,0,0,0.03);
    }
    .stat-card .stat-value {
      display: block;
      font-size: 2.2rem;
      font-weight: 700;
      line-height: 1.2;
    }
    .stat-card .stat-label {
      font-size: 0.9rem;
      color: #555;
      font-weight: 500;
    }
    .stat-card.total .stat-value { color: #333; }
    .stat-card.correct .stat-value { color: var(--correct-color); }
    .stat-card.percentage .stat-value { color: var(--primary-color); }

    /* --- Sekcja 3: Lista Odpowiedzi (ULEPSZONA) --- */
    ul { list-style-type: none; margin-left: 0; padding-left: 0; margin-top: 10px; }
    li { 
      margin-bottom: 8px; 
      padding: 10px 14px;
      border: 1px solid var(--grey-border);
      border-left-width: 4px; /* Grubsza lewa krawędź */
      border-radius: 8px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      transition: background-color 0.2s;
    }
    .response-text {
      word-break: break-word; /* Łamanie długich odpowiedzi */
    }
    .status-badge {
      font-size: 0.85rem;
      font-weight: 600;
      padding: 4px 10px;
      border-radius: 12px;
      color: white;
      white-space: nowrap; /* Zapobiega łamaniu etykiety */
      margin-left: 1rem;
    }
    
    li.correct {
      border-left-color: var(--correct-color);
      background-color: #f0fff4;
    }
    .correct-badge {
      background-color: var(--correct-color);
    }
    
    li.incorrect {
      border-left-color: var(--incorrect-color);
      background-color: #fff0f0;
    }
    .incorrect-badge {
      background-color: var(--incorrect-color);
    }
    
    /* --- Reszta (bez zmian) --- */
    .no-responses { font-style: italic; color: #777; }
    .results-actions { margin-top: 20px; padding-top: 20px; border-top: 1px solid #e9ecef; }
    .button { padding: 0.75rem 1.25rem; border: none; cursor: pointer; border-radius: 8px; font-weight: 600; transition: all 0.2s ease-in-out; }
    .button-secondary { background-color: #e9ecef; color: #333; }
    .button-secondary:not(:disabled):hover { background-color: #dbe0e4; }
    .message { padding: 1.5rem; text-align: center; border-radius: 8px; margin-bottom: 10px; font-weight: 500; }
    .loading-message { border: 1px dashed var(--primary-color); color: var(--primary-color); background-color: rgba(0, 122, 255, 0.05); }
    .empty-message { border: 1px dashed #666; color: #666; background-color: var(--grey-bg); }
  `]
})
export class SurveyResultsComponent implements OnInit {
  @Input({ required: true }) survey!: Survey;
  @Output() close = new EventEmitter<void>();

  private surveyService = inject(SurveyService);

  isLoading = signal(true);
  results = signal<QuestionResultDto[]>([]);

  ngOnInit(): void {
    this.loadResults();
  }

  loadResults(): void {
    this.isLoading.set(true);
    this.surveyService.getSurveyResults(this.survey.id)
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: (data) => {
          this.results.set(data);
        },
        error: (err) => {
          console.error('Błąd ładowania wyników:', err);
          alert(`Błąd: ${err.error?.message || 'Nie udało się pobrać wyników.'}`);
        }
      });
  }

  // Funkcja pomocnicza do sprawdzania (odporna na wielkość liter i białe znaki)
  isCorrect(result: QuestionResultDto, response: string): boolean {
    if (!result.correctAnswer) return false;
    // Porównujemy 'true' z 'Tak' (dla typu Boolean)
    if (result.questionType === 'Boolean') {
      const isCorrectBool = result.correctAnswer.toLowerCase() === 'true';
      const responseBool = response.toLowerCase() === 'tak' || response.toLowerCase() === 'true';
      return isCorrectBool === responseBool;
    }
    // Zwykłe porównanie tekstowe
    return response.trim().toLowerCase() === result.correctAnswer.trim().toLowerCase();
  }

  // Funkcja pomocnicza do liczenia poprawnych
  getCorrectCount(result: QuestionResultDto): number {
    if (!result.correctAnswer || result.responses.length === 0) {
      return 0;
    }
    return result.responses.filter(r => this.isCorrect(result, r)).length;
  }
}