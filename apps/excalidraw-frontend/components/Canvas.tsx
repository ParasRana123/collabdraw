import { useEffect, useRef } from "react";
import { Game } from "@/draw/Game";
import { useWindowSize } from "@uidotdev/usehooks";

export function Canvas({
  roomId,
  socket,
  S_shape,
  onReady,
}: {
  roomId: string;
  socket: WebSocket;
  S_shape: string;
  onReady?: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<Game | null>(null);
  const initialShapeRef = useRef(S_shape);
  const onReadyRef = useRef(onReady);
  const size = useWindowSize();

  useEffect(() => {
    onReadyRef.current = onReady;
  }, [onReady]);

  useEffect(() => {
    initialShapeRef.current = S_shape;
    gameRef.current?.setShape(S_shape);
  }, [S_shape]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const g = new Game(canvas, initialShapeRef.current, roomId, socket, () => {
      onReadyRef.current?.();
    });
    gameRef.current = g;

    return () => {
      g.destroy();
      if (gameRef.current === g) {
        gameRef.current = null;
      }
    };
  }, [roomId, socket]);

  useEffect(() => {
    gameRef.current?.drawShape();
  }, [size.width, size.height]);

  return (
    <canvas
      ref={canvasRef}
      width={size.width ?? 1200}
      height={Math.max(0, (size.height ?? 800) - 60)}
    />
  );
}
