import axios from "axios";
import { HTTP_BACKEND } from "@/config";

export default async function getExistingShapes(roomId: string) {
  try {
    const res = await axios.get(`${HTTP_BACKEND}/chat/${roomId}`);
    const shapes = res.data?.shapes;

    if (!Array.isArray(shapes)) return [];

    const parsedShapes = shapes
      .map((s: { id?: number; shape: string }) => {
        try {
          const parsed = JSON.parse(s.shape);
          return parsed && typeof parsed === "object"
            ? { ...parsed, id: s.id ?? parsed.id }
            : null;
        } catch {
          return null;
        }
      })
      .filter(Boolean);

    return parsedShapes;
  } catch (error) {
    console.error("Failed to fetch existing shapes:", error);
    return [];
  }
}
