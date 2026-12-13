import { startService } from "../http.mjs";
import { invoicingRoutes } from "./statements.mjs";
startService("invoicing", 4182, invoicingRoutes);
