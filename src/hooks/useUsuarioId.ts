import { useEffect, useState } from "react";
import { obterUsuarioId } from "@/lib/usuario";

export function useUsuarioId(): string | null {
  const [id, setId] = useState<string | null>(null);
  useEffect(() => {
    setId(obterUsuarioId());
  }, []);
  return id;
}
