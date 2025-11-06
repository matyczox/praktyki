import { Component, signal, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common'; 
import { FormsModule, NgForm } from '@angular/forms';
import { finalize } from 'rxjs'; 

// Importujemy WSZYSTKIE 3 komponenty
import { SurveyFillerComponent } from './survey-filler.component'; 
import { SurveyResultsComponent } from './survey-results.component';
import { SurveyService, Survey, Page, Question } from './survey.service';

// Definicje pustych modeli (bez zmian)
const NewEmptyQuestion: Question = { id: 0, text: 'Nowe pytanie', order: 1, pageId: 0, questionType: 'Text', isRequired: true, maxLength: 250, minValue: undefined, maxValue: undefined, correctAnswer: undefined };
const NewEmptyPage: Page = { id: 0, title: 'Nowa Strona', order: 1, questions: [{...NewEmptyQuestion}] };
const NewEmptySurvey: Survey = { id: 0, title: 'Nowa Ankieta', description: 'Opis nowej ankiety', pages: [{...NewEmptyPage}] };


@Component({
  selector: 'app-root',
  template: `
    <main class="main-container">
      <div class="content-wrapper">
        <h1 class="header">System Ankietowy</h1>

        @if (activeView() === 'edit') {
            <section class="card edit-section">
                <h2>
                  {{ editingSurvey()!.id === 0 ? 'Tworzenie Nowej Ankiety' : 'Edycja Ankiety: ' + editingSurvey()!.title }}
                </h2>
                <form #editForm="ngForm" (ngSubmit)="saveSurveyChanges(editForm)">
                    <input name="editTitle" [ngModel]="editingSurvey()!.title" (ngModelChange)="updateSurveyField('title', $event)" type="text" required placeholder="Tytuł Ankiety" class="input-field"/>
                    <textarea name="editDescription" [ngModel]="editingSurvey()!.description" (ngModelChange)="updateSurveyField('description', $event)" required rows="2" placeholder="Opis Ankiety" class="input-field"></textarea>
                    
                    <h3>Strony Ankiety ({{ editingSurvey()!.pages.length }})</h3>
                    <div class="page-management-container">
                      @for (page of editingSurvey()!.pages; track page.order) {
                        <div class="page-block">
                            <input name="pageTitle_{{page.order}}" [ngModel]="page.title" (ngModelChange)="updatePageField(page.order, 'title', $event)" type="text" required placeholder="Tytuł strony" class="input-field page-title-input"/>
                            <button type="button" (click)="removePage(page.order)" class="button button-danger button-small">Usuń Stronę</button>
                            
                            <h4>Pytania na Stronie {{ page.order }} ({{ page.questions.length }})</h4>
                            <div class="question-list">
                              @for (question of page.questions; track question.order) {
                                <div class="question-item">
                                    <input name="qText_{{page.order}}_{{question.order}}" [ngModel]="question.text" (ngModelChange)="updateQuestionField(page.order, question.order, 'text', $event)" type="text" required placeholder="Treść pytania" class="input-field question-text-input"/>
                                    
                                    <select name="qType_{{page.order}}_{{question.order}}" [ngModel]="question.questionType" (ngModelChange)="updateQuestionType(page.order, question.order, $event)" class="input-field select-field" required>
                                      <option value="Text">Tekstowe</option>
                                      <option value="Numeric">Liczbowe</option>
                                      <option value="Boolean">Logiczne</option>
                                    </select>

                                    @if (question.questionType === 'Text' || question.questionType === 'Numeric') {
                                      <input 
                                        name="qCorrect_{{page.order}}_{{question.order}}"
                                        [ngModel]="question.correctAnswer"
                                        (ngModelChange)="updateQuestionField(page.order, question.order, 'correctAnswer', $event)"
                                        type="text" 
                                        placeholder="Opcjonalna poprawna odpowiedź" 
                                        class="input-field correct-answer-input"
                                      />
                                    } @else if (question.questionType === 'Boolean') {
                                      <select
                                        name="qCorrect_{{page.order}}_{{question.order}}"
                                        [ngModel]="question.correctAnswer"
                                        (ngModelChange)="updateQuestionField(page.order, question.order, 'correctAnswer', $event)"
                                        class="input-field correct-answer-input"
                                      >
                                        <option [ngValue]="undefined">Brak poprawnej odpowiedzi</option>
                                        <option value="true">Poprawna to: Tak</option> 
                                        <option value="false">Poprawna to: Nie</option>
                                      </select>
                                    }
                                    
                                    <div class="question-options-wrapper">
                                      @if (question.questionType === 'Text') {
                                        <input name="qMaxLen_{{page.order}}_{{question.order}}" [ngModel]="question.maxLength" (ngModelChange)="updateQuestionField(page.order, question.order, 'maxLength', $event)" type="number" min="1" max="250" placeholder="Max Długość (np. 250)" class="input-field param-field"/>
                                      } @else if (question.questionType === 'Numeric') {
                                        <input name="qMinVal_{{page.order}}_{{question.order}}" [ngModel]="question.minValue" (ngModelChange)="updateQuestionField(page.order, question.order, 'minValue', $event)" type="number" placeholder="Min Wartość" class="input-field param-field"/>
                                        <input name="qMaxVal_{{page.order}}_{{question.order}}" [ngModel]="question.maxValue" (ngModelChange)="updateQuestionField(page.order, question.order, 'maxValue', $event)" type="number" placeholder="Max Wartość" class="input-field param-field"/>
                                      }
                                    </div>

                                    <button type="button" (click)="removeQuestion(page.order, question.order)" class="button button-danger button-small">Usuń Pytanie</button>
                                </div>
                              }
                            </div>
                            <button type="button" (click)="addQuestion(page.order)" class="button button-secondary button-add-q"> + Dodaj Pytanie </button>
                        </div>
                      }
                    </div>
                    
                    <div class="edit-actions">
                        <button type="button" (click)="addPage()" class="button button-secondary"> + Dodaj Nową Stronę</button>
                        <button type="button" (click)="activeView.set('list')" class="button button-secondary"> Anuluj </button>
                        <button type="submit" [disabled]="isSaving() || editForm.invalid" class="button button-primary">
                          {{ isSaving() ? 'Zapisywanie...' : (editingSurvey()!.id === 0 ? 'Stwórz Ankietę' : 'Zapisz Zmiany') }}
                        </button>
                    </div>
                </form>
            </section>
        } 
        
        @else if (activeView() === 'fill') {
          <app-survey-filler 
            [survey]="selectedSurvey()!" 
            (formSubmitted)="onFormSubmitted()"
            (close)="activeView.set('list')"
          />
        } 
        
        @else if (activeView() === 'results') {
          <app-survey-results 
            [survey]="selectedSurvey()!"
            (close)="activeView.set('list')"
          />
        }
        
        @else {
            <section class="card">
              <h2>Zarządzaj Ankietami</h2>
              <button (click)="startNewSurvey()" class="button button-primary">
                 + Stwórz Nową Ankietę
              </button>
            </section>

            <section>
                <h2>Aktualne Ankiety ({{ surveys().length }})</h2>
                @if (isLoading()) {
                  <div class="message loading-message">Ładowanie ankiet...</div>
                } @else if (surveys().length === 0) {
                  <div class="message empty-message">Brak ankiet.</div>
                } @else {
                  <div class="survey-list">
                    @for (survey of surveys(); track survey.id) {
                      <div class="survey-item">
                        <div>
                          <h3>{{ survey.title }}</h3>
                          <p>{{ survey.description }}</p>
                          <p class="survey-meta">
                            Stron: {{ survey.pages.length || 0 }} | Pytań: {{ totalQuestions(survey) }} 
                          </p>
                        </div>
                        <div class="survey-actions">
                          <button (click)="startFill(survey)" class="button button-primary">Wypełnij</button>
                          <button (click)="startViewResults(survey)" class="button button-secondary">Wyniki</button>
                          <button (click)="startEdit(survey)" class="button button-secondary">Edytuj</button>
                          <button (click)="confirmDelete(survey)" class="button button-danger">Usuń</button>
                        </div>
                      </div>
                    }
                  </div>
                }
            </section>
        }

        @if (surveyToDelete()) {
          <div class="modal-overlay">
            <div class="modal-content">
              <p>Potwierdź usunięcie</p>
              <p>Czy na pewno usunąć: <span>{{ surveyToDelete()?.title }}</span>?</p>
              <button (click)="surveyToDelete.set(null)" class="button button-secondary">Anuluj</button>
              <button (click)="deleteSurveyConfirmed()" [disabled]="isDeleting()" class="button button-danger">
                {{ isDeleting() ? 'Usuwanie...' : 'Usuń' }}
              </button>
            </div>
          </div>
        }

      </div>
    </main>
  `,
  // Style (z 1 dodaną linijką)
  styles: [`
    /* === RESET I GLOBALNE STYLE === */
    :host {
      display: block;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      background-color: #f4f7f6;
      color: #333;
      line-height: 1.6;
    }
    
    *, *::before, *::after {
      box-sizing: border-box;
    }

    /* === GŁÓWNY LAYOUT === */
    .main-container { padding: 20px; }
    .content-wrapper { 
      max-width: 900px; 
      margin: 2rem auto; 
    }
    
    .header { 
      color: #111; 
      font-size: 2.2rem;
      font-weight: 700;
      border-bottom: 2px solid #e0e0e0; 
      padding-bottom: 0.5rem; 
      margin-bottom: 2rem;
    }
    h2, h3, h4 { 
      margin-top: 1rem; 
      margin-bottom: 0.75rem; 
      font-weight: 600;
      color: #222;
    }
    h2 { font-size: 1.8rem; }
    h3 { font-size: 1.4rem; color: #444; }
    h4 { font-size: 1.1rem; }

    /* === KARTY === */
    .card { 
      background: #ffffff;
      border: none;
      border-radius: 12px; 
      padding: 1.5rem 2rem; 
      margin-bottom: 2rem; 
      box-shadow: 0 4px 12px rgba(0,0,0,0.05);
    }

    /* === BLOKI FORMULARZA (Strona / Pytanie) === */
    .page-block { 
      background-color: #fafafa;
      border: 1px solid #e0e0e0;
      border-radius: 8px; 
      padding: 1.5rem; 
      margin-bottom: 1.5rem; 
    }
    .question-item { 
      border-bottom: 1px solid #eef; 
      padding-bottom: 1rem; 
      margin-bottom: 1rem; 
    }
    .question-item:last-child {
      border-bottom: none;
      margin-bottom: 0;
    }

    /* === PRZYCISKI === */
    .button { 
      padding: 0.75rem 1.25rem; 
      border: none; 
      cursor: pointer; 
      border-radius: 8px; 
      font-weight: 600;
      margin-right: 8px; 
      transition: all 0.2s ease-in-out;
    }
    .button:disabled {
      opacity: 0.6;
      cursor: not-allowed;
      transform: none;
      box-shadow: none;
    }
    .button-primary { 
      background-color: #007aff; 
      color: white; 
    }
    .button-primary:not(:disabled):hover {
      transform: translateY(-2px);
      box-shadow: 0 4px 8px rgba(0, 122, 255, 0.2);
    }
    .button-secondary { 
      background-color: #e9ecef; 
      color: #333; 
    }
    .button-secondary:not(:disabled):hover {
      background-color: #dbe0e4;
    }
    .button-danger { 
      background-color: #dc3545; 
      color: white; 
    }
    .button-danger:not(:disabled):hover {
      background-color: #c82333;
    }
    .button-small { 
      padding: 0.25rem 0.75rem; 
      font-size: 0.85rem; 
      border-radius: 6px;
    }
    .button-add-q { margin-top: 1rem; }

    .edit-actions { 
      display: flex; 
      justify-content: flex-end; 
      margin-top: 20px; 
      padding-top: 20px; 
      border-top: 1px solid #e9ecef; 
    }
    .edit-actions button:first-child {
      margin-right: auto; 
    }

    /* === POLA FORMULARZA === */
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
    .page-title-input { font-weight: bold; }
    .select-field { width: 50%; display: inline-block; margin-right: 10px; }
    .param-field { width: calc(50% - 10px); display: inline-block; }

    /* === POPRAWKA STYLU DLA "POPRAWNEJ ODPOWIEDZI" === */
    .correct-answer-input {
      background-color: #fffde7 !important; /* Ważne, aby nadpisać focus */
      border-color: #fdd835;
    }
    .correct-answer-input:focus {
      border-color: #f57f17;
      box-shadow: 0 0 0 3px rgba(245, 127, 23, 0.1);
    }

    /* === POPRAWKA CSS DLA WRAPPERA OPCJI === */
    .question-options-wrapper {
      min-height: 45px; 
    }

    /* === LISTA ANKIET === */
    .survey-list { margin-top: 1.5rem; }
    .survey-item { 
      background-color: #fff;
      border: 1px solid #e9ecef;
      padding: 1rem 1.5rem; 
      margin-bottom: 1rem; 
      display: flex; 
      justify-content: space-between; 
      align-items: center; 
      border-radius: 8px;
      box-shadow: 0 2px 6px rgba(0,0,0,0.04);
      transition: transform 0.2s, box-shadow 0.2s;
    }
    .survey-item:hover {
      transform: translateY(-3px);
      box-shadow: 0 6px 14px rgba(0,0,0,0.07);
    }
    .survey-meta { 
      font-size: 0.9em; 
      color: #007aff;
      font-weight: 500;
    }
    .survey-actions button { margin-left: 8px; }

    /* === MODALE === */
    .modal-overlay { 
      position: fixed; top: 0; left: 0; width: 100%; height: 100%; 
      background: rgba(0,0,0,0.5); 
      display: flex; justify-content: center; align-items: center; 
      z-index: 1000;
      backdrop-filter: blur(5px);
    }
    .modal-content { 
      background: white; 
      padding: 2rem; 
      border-radius: 12px; 
      max-width: 600px; 
      max-height: 80vh; 
      overflow-y: auto;
      box-shadow: 0 10px 30px rgba(0,0,0,0.1);
    }

    /* === WIADOMOŚCI (Ładowanie, Błędy) === */
    .message { 
      padding: 1.5rem; 
      text-align: center; 
      border-radius: 8px; 
      margin-bottom: 10px; 
      font-weight: 500;
    }
    .loading-message { 
      border: 1px dashed #007aff;
      color: #007aff;
      background-color: rgba(0, 122, 255, 0.05);
    }
    .empty-message { 
      border: 1px dashed #666;
      color: #666;
      background-color: #f9f9f9;
    }
  `],
  standalone: true,
  imports: [CommonModule, FormsModule, SurveyFillerComponent, SurveyResultsComponent], 
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  private surveyService = inject(SurveyService);
  
  // Stany
  surveys = signal<Survey[]>([]);
  isLoading = signal(false);
  isSaving = signal(false); 
  isDeleting = signal(false);
  
  // Poprawiona logika stanu
  selectedSurvey = signal<Survey | null>(null); 
  editingSurvey = signal<Survey | null>(null); 
  activeView = signal<'list' | 'edit' | 'fill' | 'results'>('list');
  surveyToDelete = signal<Survey | null>(null);

  constructor() {
    this.loadSurveys();
  }

  // --- Logika ładowania i obliczeń ---
  loadSurveys() {
    this.isLoading.set(true);
    this.surveyService.getSurveys().subscribe({
      next: (data) => this.surveys.set(data.sort((a, b) => a.id - b.id)),
      error: (err) => {
        console.error('Błąd ładowania ankiet:', err);
        this.isLoading.set(false);
      },
      complete: () => this.isLoading.set(false)
    });
  }

  totalQuestions(survey: Survey): number {
    return survey.pages ? survey.pages.reduce((count, page) => count + (page.questions?.length || 0), 0) : 0;
  }
  
  // --- Logika Akcji ---
  
  confirmDelete(survey: Survey) { 
    this.surveyToDelete.set(survey); 
  }

  deleteSurveyConfirmed() {
    const survey = this.surveyToDelete();
    if (!survey) return;
    this.isDeleting.set(true);
    this.surveyService.deleteSurvey(survey.id)
      .pipe(finalize(() => this.isDeleting.set(false)))
      .subscribe({
        next: () => {
          this.surveys.update(current => current.filter(s => s.id !== survey.id));
          this.surveyToDelete.set(null);
        },
        error: (err) => console.error('Błąd podczas usuwania ankiety:', err)
    });
  }
  
  // --- ZARZĄDZANIE WIDOKAMI ---

  startNewSurvey() {
    this.editingSurvey.set(JSON.parse(JSON.stringify(NewEmptySurvey)));
    this.activeView.set('edit');
  }

  startEdit(survey: Survey) {
    this.isLoading.set(true);
    this.surveyService.getSurveyById(survey.id).subscribe({
      next: (fullSurvey) => {
        this.editingSurvey.set(fullSurvey);
        this.activeView.set('edit');
        this.isLoading.set(false);
      },
      error: (err) => {
        console.error("Błąd ładowania ankiety do edycji:", err);
        alert("Nie udało się załadować ankiety.");
        this.isLoading.set(false);
      }
    });
  }

  startFill(survey: Survey) {
    this.isLoading.set(true);
    this.surveyService.getSurveyById(survey.id).subscribe({
      next: (fullSurvey) => {
        this.selectedSurvey.set(fullSurvey);
        this.activeView.set('fill');
        this.isLoading.set(false);
      },
      error: (err) => {
        console.error("Błąd ładowania ankiety do wypełnienia:", err);
        alert("Nie udało się załadować ankiety.");
        this.isLoading.set(false);
      }
    });
  }

  startViewResults(survey: Survey) {
    this.selectedSurvey.set(survey);
    this.activeView.set('results');
  }

  onFormSubmitted() {
    this.activeView.set('list');
    alert('Dziękujemy za wypełnienie ankiety!');
  }

  // --- Logika Edytora (zapis) ---

  saveSurveyChanges(form: NgForm) {
    const surveyToSave = this.editingSurvey();
    if (!surveyToSave || form.invalid) return;

    this.isSaving.set(true);
    const finalSurvey = this.normalizeOrders(surveyToSave);
    const saveOperation = finalSurvey.id === 0
        ? this.surveyService.createSurvey(finalSurvey)
        : this.surveyService.updateSurvey(finalSurvey);

    saveOperation
        .pipe(finalize(() => this.isSaving.set(false)))
        .subscribe({
            next: () => {
                this.loadSurveys(); 
                this.activeView.set('list');
                this.editingSurvey.set(null);
            },
            error: (err) => {
                console.error('BŁĄD Z API: Zapis nie powiódł się.', err);
                this.loadSurveys(); 
            }
        });
  }

  private normalizeOrders(survey: Survey): Survey {
    survey.pages.forEach((page, pageIndex) => {
        page.order = pageIndex + 1;
        page.questions.forEach((question, questionIndex) => {
            question.order = questionIndex + 1;
        });
    });
    return survey;
  }

  // --- Logika wiązania danych edytora (zaktualizowana) ---

  updateSurveyField(field: 'title' | 'description', value: string) { 
    this.editingSurvey.update(s => { 
      if (s) s[field] = value; 
      return s; 
    }); 
  }

  updatePageField(pageOrder: number, field: 'title', value: string) { 
    this.editingSurvey.update(s => { 
      const page = s?.pages.find(p => p.order === pageOrder); 
      if (page) page[field] = value; 
      return s; 
    }); 
  }

  updateQuestionField(pageOrder: number, questionOrder: number, field: keyof Question, value: any) { 
    this.editingSurvey.update(s => { 
      const page = s?.pages.find(p => p.order === pageOrder); 
      const question = page?.questions.find(q => q.order === questionOrder); 
      if (question) { 
        if (field === 'maxLength' || field === 'minValue' || field === 'maxValue') { 
          (question as any)[field] = (value === null || value === "") ? undefined : Number(value); 
        } else { 
          (question as any)[field] = value; 
        } 
      } 
      return s; 
    }); 
  }

  updateQuestionType(pageOrder: number, questionOrder: number, newType: 'Text' | 'Numeric' | 'Boolean') { 
    this.editingSurvey.update(s => { 
      const page = s?.pages.find(p => p.order === pageOrder); 
      const question = page?.questions.find(q => q.order === questionOrder); 
      if (question) { 
        question.questionType = newType; 
        question.maxLength = undefined; 
        question.minValue = undefined; 
        question.maxValue = undefined;
        question.correctAnswer = undefined; // Czyścimy odpowiedź
        
        if (newType === 'Text') { 
          question.maxLength = 250; 
        } 
      } 
      return s; 
    }); 
  }

  addPage() { 
    this.editingSurvey.update(s => { 
      if (!s) return null; 
      const newOrder = s.pages.length + 1; 
      const newPage: Page = JSON.parse(JSON.stringify(NewEmptyPage)); 
      newPage.order = newOrder; 
      s.pages.push(newPage); 
      return s; 
    }); 
  }

  removePage(orderToRemove: number) { 
    this.editingSurvey.update(s => { 
      if (!s) return null; 
      s.pages = s.pages.filter(p => p.order !== orderToRemove); 
      s.pages.forEach((p, i) => p.order = i + 1); 
      return s; 
    }); 
  }

  addQuestion(pageOrder: number) { 
    this.editingSurvey.update(s => { 
      const page = s?.pages.find(p => p.order === pageOrder); 
      if (!page) return s; 
      const newOrder = page.questions.length + 1; 
      const newQuestion: Question = JSON.parse(JSON.stringify(NewEmptyQuestion)); 
      newQuestion.order = newOrder; 
      page.questions.push(newQuestion); 
      return s; 
    }); 
  }

  removeQuestion(pageOrder: number, questionOrder: number) { 
    this.editingSurvey.update(s => { 
      const page = s?.pages.find(p => p.order === pageOrder); 
      if (!page) return s; 
      page.questions = page.questions.filter(q => q.order !== questionOrder); 
      page.questions.forEach((q, i) => q.order = i + 1); 
      return s; 
    }); 
  }
}