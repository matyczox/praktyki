import { Component, inject, Input, Output, EventEmitter, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators, FormArray } from '@angular/forms';
import { Survey, Question, SurveyService, ResponseDto } from './survey.service'; // Importujemy modele
import { finalize } from 'rxjs';

@Component({
  selector: 'app-survey-filler',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule], // WAŻNE: Importujemy ReactiveFormsModule
  template: `
    <div class="filler-container card">
      <h2>Wypełniasz: {{ survey.title }}</h2>
      <p>{{ survey.description }}</p>
      
      @if (form) {
        <form [formGroup]="form" (ngSubmit)="onSubmit()">
          
          <div formArrayName="pages">
            @for (page of survey.pages; track page.id; let pIndex = $index) {
              <div class="page-block" [formGroupName]="pIndex">
                <h4>Strona {{ pIndex + 1 }}: {{ page.title }}</h4>
                
                <div formArrayName="questions">
                  @for (question of page.questions; track question.id; let qIndex = $index) {
                    <div class="question-item" [formGroupName]="qIndex">
                      <label class="question-label">
                        {{ question.order }}. {{ question.text }} <span>*</span>
                      </label>
                      
                      @switch (question.questionType) {
                        @case ('Text') {
                          <input type="text" [formControlName]="'value'" class="input-field" [maxlength]="question.maxLength || 250">
                        }
                        @case ('Numeric') {
                          <input 
                            type="number" 
                            [formControlName]="'value'" 
                            class="input-field"
                            [min]="question.minValue ?? null" [max]="question.maxValue ?? null" >
                        }
                        @case ('Boolean') {
                          <select [formControlName]="'value'" class="input-field select-field">
                            <option [value]="null" disabled>Wybierz...</option>
                            <option [value]="true">Tak</option>
                            <option [value]="false">Nie</option>
                          </select>
                        }
                      }

                      @if (getQuestionControl(pIndex, qIndex).invalid && getQuestionControl(pIndex, qIndex).touched) {
                        <div class="error-message">Odpowiedź jest wymagana.</div>
                      }
                    </div>
                  }
                </div>
              </div>
            }
          </div>

          <div class="filler-actions">
            <button type="button" (click)="onCancel()" class="button button-secondary">Anuluj</button>
            <button type="submit" [disabled]="form.invalid || isSubmitting()" class="button button-primary">
              {{ isSubmitting() ? 'Wysyłanie...' : 'Wyślij Odpowiedzi' }}
            </button>
          </div>

        </form>
      } @else {
        <p class="loading-message">Ładowanie formularza...</p>
      }
    </div>
  `,
  // Style (bez zmian)
styles: [`
    /* Importujemy style globalne (gdyby były w osobnym pliku) */
    /* Ponieważ są izolowane, musimy powtórzyć kluczowe style */

    h2, h4 { 
      margin-top: 1rem; 
      margin-bottom: 0.75rem; 
      font-weight: 600;
      color: #222;
    }
    h2 { font-size: 1.8rem; }
    h4 { font-size: 1.1rem; }
    p { line-height: 1.6; }

    .card { 
      background: #ffffff;
      border: none;
      border-radius: 12px; 
      padding: 1.5rem 2rem; 
      margin-bottom: 2rem; 
      box-shadow: 0 4px 12px rgba(0,0,0,0.05);
    }
    
    .page-block { 
      background-color: #fafafa;
      border: 1px solid #e0e0e0;
      border-radius: 8px; 
      padding: 1.5rem; 
      margin-bottom: 1.5rem; 
    }
    .question-item { margin-bottom: 1.5rem; }
    .question-label { 
      display: block; 
      font-weight: 600; 
      margin-bottom: 8px;
      font-size: 1.1rem;
    }
    .question-label span { color: #dc3545; margin-left: 2px; }
    
    .input-field {
      display: block;
      width: 100%;
      margin-bottom: 10px;
      padding: 0.75rem 1rem;
      border: 2px solid #e0e0e0;
      border-radius: 8px;
      background-color: #f9f9f9;
      transition: border-color 0.2s, box-shadow 0.2s;
    }
    .input-field:focus,
    .input-field:focus-within {
      border-color: #007aff;
      box-shadow: 0 0 0 3px rgba(0, 122, 255, 0.1);
      outline: none;
      background-color: #fff;
    }
    .select-field { width: 50%; }

    .filler-actions { 
      display: flex; 
      justify-content: flex-end; 
      margin-top: 20px; 
      padding-top: 20px;
      border-top: 1px solid #e9ecef;
    }
    .filler-actions button:first-child {
      margin-right: auto; /* Anuluj po lewej */
    }

    .error-message { color: #dc3545; font-size: 0.9em; margin-top: 5px; font-weight: 500; }
    .loading-message { padding: 1.5rem; text-align: center; border-radius: 8px; border: 1px dashed #007aff; color: #007aff; background-color: rgba(0, 122, 255, 0.05); }

    .button { 
      padding: 0.75rem 1.25rem; 
      border: none; 
      cursor: pointer; 
      border-radius: 8px; 
      font-weight: 600;
      margin-right: 8px; 
      transition: all 0.2s ease-in-out;
    }
    .button:disabled { opacity: 0.6; cursor: not-allowed; }
    .button-primary { background-color: #007aff; color: white; }
    .button-primary:not(:disabled):hover { transform: translateY(-2px); box-shadow: 0 4px 8px rgba(0, 122, 255, 0.2); }
    .button-secondary { background-color: #e9ecef; color: #333; }
    .button-secondary:not(:disabled):hover { background-color: #dbe0e4; }
  `]
})
export class SurveyFillerComponent implements OnInit {
  @Input({ required: true }) survey!: Survey;
  @Output() formSubmitted = new EventEmitter<void>();
  @Output() close = new EventEmitter<void>();

  private fb = inject(FormBuilder);
  private surveyService = inject(SurveyService);

  form!: FormGroup; // Znak '!' oznacza, że zainicjujemy to w ngOnInit
  isSubmitting = signal(false);

  ngOnInit(): void {
    this.form = this.buildForm();
  }

  // Budujemy strukturę formularza pasującą do ankiety
  buildForm(): FormGroup {
    const pageGroups = this.survey.pages.map(page => {
      const questionGroups = page.questions.map(question => {
        // Każde pytanie to FormGroup, aby przechować ID i Wartość
        return this.fb.group({
          questionId: [question.id], // Przechowujemy ID, ale nie edytujemy
          value: [null, [Validators.required]] // Wartość jest kontrolowana i wymagana
        });
      });
      return this.fb.group({
        questions: this.fb.array(questionGroups)
      });
    });
    return this.fb.group({
      pages: this.fb.array(pageGroups)
    });
  }

  // Funkcja pomocnicza do pobrania kontrolki (dla walidacji w szablonie)
  getQuestionControl(pageIndex: number, questionIndex: number): FormGroup {
    const pagesArray = this.form.get('pages') as FormArray;
    const questionsArray = pagesArray.at(pageIndex).get('questions') as FormArray;
    return questionsArray.at(questionIndex) as FormGroup;
  }

  onCancel(): void {
    this.close.emit();
  }

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched(); // Pokaż błędy, jeśli formularz jest niepoprawny
      return;
    }

    this.isSubmitting.set(true);

    // Musimy przekształcić dane z formularza na płaską listę ResponseDto
    const formValue = this.form.value;
    const responses: ResponseDto[] = [];

    formValue.pages.forEach((page: any) => {
      page.questions.forEach((question: any) => {
        responses.push({
          questionId: question.questionId,
          value: String(question.value) // Upewniamy się, że wysyłamy string
        });
      });
    });

    this.surveyService.submitAnswers(this.survey.id, responses)
      .pipe(finalize(() => this.isSubmitting.set(false)))
      .subscribe({
        next: () => {
          console.log('Odpowiedzi wysłane pomyślnie!');
          this.formSubmitted.emit(); // Sygnalizujemy sukces do rodzica
        },
        error: (err) => {
          console.error('Błąd podczas wysyłania odpowiedzi:', err);
          alert(`Błąd: ${err.error?.message || 'Nie udało się wysłać odpowiedzi.'}`);
        }
      });
  }
}