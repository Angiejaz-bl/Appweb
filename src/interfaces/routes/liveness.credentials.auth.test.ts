import test from "node:test";
import assert from "node:assert/strict";
import type { NextFunction, Request, Response } from "express";
import { authenticateToken } from "../middlewares/auth.middleware.js";
test("rejects missing JWT before protected work", async () => {
 const result: { status?: number } = {}; const res = { status(n: number) { result.status = n; return this; }, json() { return this; } } as unknown as Response;
 let next = false; await authenticateToken({ headers: {} } as Request, res, (() => { next = true; }) as NextFunction);
 assert.equal(result.status, 401); assert.equal(next, false);
});