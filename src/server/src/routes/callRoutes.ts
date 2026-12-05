import { Router } from "express";
import { asyncHandler } from "../middleware/asyncHandler";
import { createCall, listCalls, getCall } from "../controllers/callController";

const router = Router();

router.post("/", asyncHandler(createCall));
router.get("/", asyncHandler(listCalls));
router.get("/:id", asyncHandler(getCall));

export default router;