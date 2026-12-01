import { apiClient } from "../client";
import type { Paginated } from "../models";
import { authHeader } from "@/lib/auth";
import { toQuery, type ListParams } from "./query";

/** Weigh-ins, workouts, daily body logs, aggregates and calculators (`/api/tracking/me/*`). */

/** List endpoints aren't typed in the API docs; accept a page or a bare array. */
export type ListResult<T> = Paginated<T> | T[];
export const itemsOf = <T>(r: ListResult<T> | null | undefined): T[] =>
  Array.isArray(r) ? r : (r?.items ?? []);

/* ---- Weigh-ins ---- */

export interface WeighIn {
  weighInId: string;
  weightKg: number;
  /** ISO timestamp. */
  measuredAt: string;
  notes?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface WeighInInput {
  weightKg: number;
  measuredAt?: string;
  notes?: string | null;
}

const weighIns = "/api/tracking/me/weigh-ins";

export function listWeighIns(params?: ListParams): Promise<ListResult<WeighIn>> {
  return apiClient.get<ListResult<WeighIn>>(`${weighIns}${toQuery(params)}`, { headers: authHeader() });
}

export function createWeighIn(input: WeighInInput): Promise<WeighIn> {
  return apiClient.post<WeighIn>(weighIns, input, { headers: authHeader() });
}

export function updateWeighIn(id: string, input: Partial<WeighInInput>): Promise<WeighIn> {
  return apiClient.patch<WeighIn>(`${weighIns}/${encodeURIComponent(id)}`, input, { headers: authHeader() });
}

export function deleteWeighIn(id: string): Promise<null> {
  return apiClient.delete<null>(`${weighIns}/${encodeURIComponent(id)}`, { headers: authHeader() });
}

/* ---- Workouts ---- */

export type WorkoutType = "cardio" | "strength" | "flexibility" | "sports" | "walking" | "other";
export type WorkoutIntensity = "light" | "moderate" | "vigorous";

export interface Workout {
  workoutId: string;
  name: string;
  durationMinutes: number;
  caloriesBurned: number;
  type?: WorkoutType | null;
  intensity?: WorkoutIntensity | null;
  /** ISO timestamp. */
  performedAt: string;
  notes?: string | null;
}

export interface WorkoutInput {
  name: string;
  durationMinutes: number;
  caloriesBurned: number;
  type?: WorkoutType | null;
  intensity?: WorkoutIntensity | null;
  performedAt?: string;
  notes?: string | null;
}

const workouts = "/api/tracking/me/workouts";

export function listWorkouts(params?: ListParams): Promise<ListResult<Workout>> {
  return apiClient.get<ListResult<Workout>>(`${workouts}${toQuery(params)}`, { headers: authHeader() });
}

export function createWorkout(input: WorkoutInput): Promise<Workout> {
  return apiClient.post<Workout>(workouts, input, { headers: authHeader() });
}

export function updateWorkout(id: string, input: Partial<WorkoutInput>): Promise<Workout> {
  return apiClient.patch<Workout>(`${workouts}/${encodeURIComponent(id)}`, input, { headers: authHeader() });
}

export function deleteWorkout(id: string): Promise<null> {
  return apiClient.delete<null>(`${workouts}/${encodeURIComponent(id)}`, { headers: authHeader() });
}

/* ---- Daily body logs ---- */

export interface BodyMeasurements {
  waistCm?: number | null;
  hipsCm?: number | null;
  chestCm?: number | null;
  neckCm?: number | null;
  armCm?: number | null;
  thighCm?: number | null;
  bodyFatPercent?: number | null;
}

export interface BodyLogInput {
  steps?: number | null;
  sleepHours?: number | null;
  bedtime?: string | null;
  wakeTime?: string | null;
  energy?: number | string | null;
  mood?: string | null;
  sleepQuality?: number | string | null;
  measurements?: BodyMeasurements;
  notes?: string | null;
}

export interface BodyLog extends BodyLogInput {
  /** YYYY-MM-DD. */
  date: string;
  createdAt?: string;
  updatedAt?: string;
}

const bodyLogs = "/api/tracking/me/body-logs";

export function listBodyLogs(range?: { from?: string; to?: string }): Promise<ListResult<BodyLog>> {
  return apiClient.get<ListResult<BodyLog>>(`${bodyLogs}${toQuery(range)}`, { headers: authHeader() });
}

export function getBodyLog(date: string): Promise<BodyLog> {
  return apiClient.get<BodyLog>(`${bodyLogs}/${encodeURIComponent(date)}`, { headers: authHeader() });
}

/** Create or update a day. Omitted fields are kept; `null` clears a field. */
export function putBodyLog(date: string, input: BodyLogInput): Promise<BodyLog> {
  return apiClient.put<BodyLog>(`${bodyLogs}/${encodeURIComponent(date)}`, input, { headers: authHeader() });
}

export function deleteBodyLog(date: string): Promise<null> {
  return apiClient.delete<null>(`${bodyLogs}/${encodeURIComponent(date)}`, { headers: authHeader() });
}

/* ---- Aggregates ---- */

/** Per-day series with averages; the response shape isn't described in the API docs. */
export function getAggregates(params?: { days?: number; endDate?: string }): Promise<Record<string, unknown>> {
  return apiClient.get<Record<string, unknown>>(`/api/tracking/me/aggregates${toQuery(params)}`, {
    headers: authHeader(),
  });
}

/* ---- Calculators ---- */

export type ActivityLevel =
  | "sedentary"
  | "lightly_active"
  | "moderately_active"
  | "very_active"
  | "extra_active";
export type CalorieGoal = "weight_loss" | "maintenance" | "weight_gain";

export interface BodyInput {
  heightCm?: number;
  weightKg?: number;
  age?: number;
  sex?: "male" | "female";
  activityLevel?: ActivityLevel;
}

export interface BmiResult {
  bmi: number;
  category?: string | null;
  interpretation: string;
}

export interface TdeeResult {
  bmrCalories: number;
  tdeeCalories: number;
  method: string;
}

export interface CalorieTargetResult extends TdeeResult {
  goal: string;
  calorieAdjustment: number;
  targetCalories: number;
  interpretation: string;
}

/** Missing height/weight fall back to the values saved on the profile. */
export function calculateBmi(input: { heightCm?: number; weightKg?: number } = {}): Promise<BmiResult> {
  return apiClient.post<BmiResult>("/api/tracking/me/calculators/bmi", input, { headers: authHeader() });
}

export function calculateTdee(input: BodyInput = {}): Promise<TdeeResult> {
  return apiClient.post<TdeeResult>("/api/tracking/me/calculators/tdee", input, { headers: authHeader() });
}

export function calculateCalories(input: BodyInput & { goal?: CalorieGoal } = {}): Promise<CalorieTargetResult> {
  return apiClient.post<CalorieTargetResult>("/api/tracking/me/calculators/calories", input, {
    headers: authHeader(),
  });
}
