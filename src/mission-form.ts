import { z } from "zod";
import { waypointSchema } from "./mission-storage";

function coordinateInput(label: string) {
  return z.string().trim().min(1, `Enter a ${label}.`)
    .pipe(z.string().regex(/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i, "Enter a decimal number."))
    .transform(Number);
}

export const waypointFormSchema = z.object({
  latitude: coordinateInput("latitude").pipe(waypointSchema.shape.latitude),
  longitude: coordinateInput("longitude").pipe(waypointSchema.shape.longitude),
});
