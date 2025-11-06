import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

// --- Interfejsy Główne (Używane w całej aplikacji) ---

export interface Question {
  id: number;
  text: string;
  order: number;
  pageId: number;
  questionType: 'Text' | 'Numeric' | 'Boolean'; 
  isRequired: boolean;
  maxLength?: number;
  minValue?: number;
  maxValue?: number;
  correctAnswer?: string; // <-- DODANE
}

export interface Page {
  id: number;
  title: string;
  order: number;
  questions: Question[];
}

export interface Survey {
  id: number;
  title: string;
  description: string;
  pages: Page[];
}

// --- DTO dla Tworzenia (POST) - (bez ID) ---
interface QuestionCreateDto {
  text: string;
  order: number;
  questionType: 'Text' | 'Numeric' | 'Boolean';
  maxLength?: number;
  minValue?: number;
  maxValue?: number;
  correctAnswer?: string; // <-- DODANE
}

interface PageCreateDto {
  title: string;
  order: number;
  questions: QuestionCreateDto[];
}

interface SurveyCreateDto {
  title: string;
  description: string;
  pages: PageCreateDto[];
}

// --- DTO dla Aktualizacji (PUT) - (z ID) ---
export type SurveyUpdateDto = Survey;


// --- Interfejsy dla Widoku 2 i 3 (Wypełnianie i Wyniki) ---
export interface ResponseDto {
  questionId: number;
  value: string;
}

export interface QuestionResultDto {
  questionId: number;
  questionText: string;
  questionType: string;
  correctAnswer?: string;
  responses: string[];
}


@Injectable({
  providedIn: 'root'
})
export class SurveyService {
  private http = inject(HttpClient);
  private apiUrl = 'http://localhost:5047/api'; 

  // --- Metody dla Widoku 1 (Zarządzanie) ---
  getSurveys(): Observable<Survey[]> {
    return this.http.get<Survey[]>(`${this.apiUrl}/surveys`);
  }
  
  createSurvey(survey: Survey): Observable<Survey> {
    
    // Logika mapowania: Usuwamy wszystkie 'id', 'pageId' i 'isRequired'
    const createDto: SurveyCreateDto = {
      title: survey.title,
      description: survey.description,
      pages: survey.pages.map(page => ({
        title: page.title,
        order: page.order,
        questions: page.questions.map(q => ({
          text: q.text,
          order: q.order,
          questionType: q.questionType,
          maxLength: q.maxLength,
          minValue: q.minValue,
          maxValue: q.maxValue,
          correctAnswer: q.correctAnswer // <-- DODANE
        }))
      }))
    };

    return this.http.post<Survey>(`${this.apiUrl}/surveys`, createDto);
  }

  updateSurvey(survey: SurveyUpdateDto): Observable<Survey> {
    if (!survey.id) {
        throw new Error("Cannot update survey without an ID.");
    }
    return this.http.put<Survey>(`${this.apiUrl}/surveys/${survey.id}`, survey);
  }

  deleteSurvey(id: number): Observable<any> {
    return this.http.delete(`${this.apiUrl}/surveys/${id}`);
  }

  // --- Metody dla Widoku 2 (Wypełnianie) ---
  getSurveyById(id: number): Observable<Survey> {
    return this.http.get<Survey>(`${this.apiUrl}/surveys/${id}`);
  }

  submitAnswers(surveyId: number, responses: ResponseDto[]): Observable<any> {
    return this.http.post(`${this.apiUrl}/answers/${surveyId}`, responses);
  }

  // --- Metody dla Widoku 3 (Wyniki) ---
  getSurveyResults(surveyId: number): Observable<QuestionResultDto[]> {
    return this.http.get<QuestionResultDto[]>(`${this.apiUrl}/answers/results/${surveyId}`);
  }
}