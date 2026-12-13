import { startService } from "../http.mjs";
import { billingRoutes } from "./webhooks.mjs";
startService("billing", 4181, billingRoutes);
