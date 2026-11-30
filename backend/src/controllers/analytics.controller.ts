import type { Request, Response } from "express";
import {
  getAnalyticsOverview,
  getChallengeAnalytics,
  getGovernmentAnalytics,
  getImpactAnalytics,
  getIndustryAnalytics,
  getProjectAnalytics,
  getUniversityAnalytics,
} from "../services/analytics.service.js";
import { analyticsRangeSchema } from "../validators/analytics.validator.js";

export async function overview(request: Request, response: Response): Promise<void> {
  const { range } = analyticsRangeSchema.parse(request.query);
  const data = await getAnalyticsOverview(request.auth!.userId, request.auth!.roles, range);
  response.status(200).json({ data });
}

export async function challenges(request: Request, response: Response): Promise<void> {
  const { range } = analyticsRangeSchema.parse(request.query);
  const data = await getChallengeAnalytics(request.auth!.userId, request.auth!.roles, range);
  response.status(200).json({ data });
}

export async function government(request: Request, response: Response): Promise<void> {
  const { range } = analyticsRangeSchema.parse(request.query);
  const data = await getGovernmentAnalytics(request.auth!.roles, range);
  response.status(200).json({ data });
}

export async function universities(request: Request, response: Response): Promise<void> {
  const data = await getUniversityAnalytics(request.auth!.userId, request.auth!.roles);
  response.status(200).json({ data });
}

export async function projects(request: Request, response: Response): Promise<void> {
  const { range } = analyticsRangeSchema.parse(request.query);
  const data = await getProjectAnalytics(request.auth!.userId, request.auth!.roles, range);
  response.status(200).json({ data });
}

export async function industry(request: Request, response: Response): Promise<void> {
  const { range } = analyticsRangeSchema.parse(request.query);
  const data = await getIndustryAnalytics(request.auth!.userId, request.auth!.roles, range);
  response.status(200).json({ data });
}

export async function impact(request: Request, response: Response): Promise<void> {
  const { range } = analyticsRangeSchema.parse(request.query);
  const data = await getImpactAnalytics(range);
  response.status(200).json({ data });
}
