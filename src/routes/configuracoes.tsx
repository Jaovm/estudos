import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Settings as SettingsIcon, Trash2, Volume2, Play } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  useConfiguracoes,
  tocarPreviaSom,
  type SomAlarme,
} from "@/hooks/useConfiguracoes";
import { supabase } from "@/integrations/supabase/client";
import { obterUsuarioId } from "@/lib/usuario";

export const Route = createFileRoute("/configuracoes")({
  component: ConfiguracoesPage,
});

function ConfiguracoesPage() {
  const { config, atualizar } = useConfiguracoes();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [confirmText, setConfirmText] = useState("");

  // Reset total: apaga todos os dados deste usuário no banco e limpa localStorage.
  const resetar = useMutation({
    mutationFn: async () => {
      const usuario_id = obterUsuarioId();
      // Ordem: tabelas dependentes primeiro
      await supabase.from("revisoes_agendadas").delete().eq("usuario_id", usuario_id);
      await supabase.from("sessoes_estudo").delete().eq("usuario_id", usuario_id);
      await supabase.from("ciclos_continuos").delete().eq("usuario_id", usuario_id);
      await supabase.from("insights_ia").delete().eq("usuario_id", usuario_id);
      await supabase.from("disciplinas").delete().eq("usuario_id", usuario_id);
      // Limpa preferências locais (mantém o usuario_id para continuar como mesmo dispositivo)
      try {
        localStorage.removeItem("painel_estudos_config_v1");
      } catch {
        // ignore
      }
    },
    onSuccess: () => {
      toast.success("Aplicativo resetado com sucesso.");
      qc.clear();
      navigate({ to: "/disciplinas" });
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:py-10">
      <header className="mb-6 flex items-center gap-3">
        <span className="grid h-10 w-10 place-items-center rounded-lg bg-primary/10 text-primary">
          <SettingsIcon className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Configurações</h1>
          <p className="text-sm text-muted-foreground">Personalize sons, alertas e gerencie seus dados.</p>
        </div>
      </header>

      {/* SOM DO DESCANSO */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Volume2 className="h-4 w-4" /> Sinal sonoro do descanso
          </CardTitle>
          <CardDescription>
            Toca um alarme quando o tempo de descanso termina.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex items-center justify-between gap-4">
            <Label htmlFor="som-ativo" className="cursor-pointer text-sm">
              Ativar sinal sonoro
            </Label>
            <Switch
              id="som-ativo"
              checked={config.somDescansoAtivo}
              onCheckedChange={(v) => atualizar({ somDescansoAtivo: v })}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
            <div>
              <Label className="mb-1.5 block text-sm">Som do alarme</Label>
              <Select
                value={config.somDescansoTipo}
                onValueChange={(v) => atualizar({ somDescansoTipo: v as SomAlarme })}
                disabled={!config.somDescansoAtivo}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="beep">Beep clássico</SelectItem>
                  <SelectItem value="sino">Sino suave</SelectItem>
                  <SelectItem value="alerta">Alerta urgente</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button
              variant="outline"
              onClick={() => tocarPreviaSom(config.somDescansoTipo)}
              disabled={!config.somDescansoAtivo}
              className="w-full sm:w-auto"
            >
              <Play className="mr-2 h-4 w-4" /> Ouvir prévia
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* RESET */}
      <Card className="border-destructive/30">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base text-destructive">
            <Trash2 className="h-4 w-4" /> Zona de perigo
          </CardTitle>
          <CardDescription>
            Apaga TODO o seu progresso: disciplinas, sessões, revisões, ciclos, insights e preferências.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <AlertDialog onOpenChange={(o) => !o && setConfirmText("")}>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" className="w-full sm:w-auto">
                <Trash2 className="mr-2 h-4 w-4" /> Resetar Aplicativo
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent className="max-w-[calc(100vw-2rem)] sm:max-w-lg">
              <AlertDialogHeader>
                <AlertDialogTitle>Deseja apagar todo o seu progresso?</AlertDialogTitle>
                <AlertDialogDescription>
                  Todas as disciplinas, sessões, revisões agendadas, ciclos e configurações
                  serão removidos permanentemente. <strong>Esta ação é irreversível.</strong>
                  <br />
                  <br />
                  Para confirmar, digite <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">RESETAR</code> abaixo.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <input
                type="text"
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder="Digite RESETAR"
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-destructive/40"
                autoFocus
              />
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction
                  onClick={(e) => {
                    if (confirmText.trim().toUpperCase() !== "RESETAR") {
                      e.preventDefault();
                      toast.error('Digite "RESETAR" para confirmar.');
                      return;
                    }
                    resetar.mutate();
                  }}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  disabled={resetar.isPending}
                >
                  {resetar.isPending ? "Apagando..." : "Sim, apagar tudo"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardContent>
      </Card>
    </div>
  );
}
