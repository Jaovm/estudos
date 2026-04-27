import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Plus, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  useDisciplinas,
  useCriarDisciplina,
  useAtualizarNivel,
  useRemoverDisciplina,
  useRegenerarCiclo,
  useAtualizarInibir,
  useExcluirTodasDisciplinas,
  useEditarDisciplina,
  type Disciplina,
} from "@/hooks/useDisciplinas";
import { calibrarPesoInicial, type NivelConhecimento, type TipoCognitivo } from "@/lib/algoritmos";
import { DisciplinaCard } from "@/components/disciplinas/DisciplinaCard";

const TIPOS: { value: TipoCognitivo; label: string }[] = [
  { value: "exatas", label: "Exatas" },
  { value: "humanas", label: "Humanas" },
  { value: "hibrida", label: "Híbrida" },
];

const NIVEIS: { value: NivelConhecimento; label: string }[] = [
  { value: "nenhum", label: "Nenhum" },
  { value: "baixo", label: "Baixo" },
  { value: "medio", label: "Médio" },
  { value: "bom", label: "Bom" },
  { value: "alto", label: "Alto" },
];

export const Route = createFileRoute("/disciplinas")({
  head: () => ({
    meta: [
      { title: "Disciplinas — Painel de Estudos" },
      { name: "description", content: "Gerencie suas disciplinas, níveis de conhecimento e calibragem inicial." },
    ],
  }),
  component: DisciplinasPage,
});

function DisciplinasPage() {
  const { data: disciplinas = [], isLoading } = useDisciplinas();
  const criar = useCriarDisciplina();
  const atualizarNivel = useAtualizarNivel();
  const atualizarInibir = useAtualizarInibir();
  const remover = useRemoverDisciplina();
  const excluirTodas = useExcluirTodasDisciplinas();
  const regenerar = useRegenerarCiclo();
  const editar = useEditarDisciplina();

  const [editando, setEditando] = useState<Disciplina | null>(null);
  const [edNome, setEdNome] = useState("");
  const [edTipo, setEdTipo] = useState<TipoCognitivo>("exatas");
  const [edNivel, setEdNivel] = useState<NivelConhecimento>("medio");

  function abrirEdicao(d: Disciplina) {
    setEditando(d);
    setEdNome(d.nome);
    setEdTipo(d.tipo_cognitivo);
    setEdNivel(d.nivel_conhecimento);
  }

  async function salvarEdicao() {
    if (!editando || !edNome.trim()) return;
    await editar.mutateAsync({
      id: editando.id,
      nome: edNome.trim(),
      tipo_cognitivo: edTipo,
      nivel_conhecimento: edNivel,
    });
    toast.success("Disciplina atualizada");
    setEditando(null);
  }

  const [showForm, setShowForm] = useState(false);
  const [nome, setNome] = useState("");
  const [tipo, setTipo] = useState<TipoCognitivo>("exatas");
  const [nivel, setNivel] = useState<NivelConhecimento>("medio");

  // Peso inicial é calculado internamente, sem expor preview ao usuário.

  async function onCriar(e: React.FormEvent) {
    e.preventDefault();
    if (!nome.trim()) return;
    await criar.mutateAsync({
      nome: nome.trim(),
      tipo_cognitivo: tipo,
      nivel_conhecimento: nivel,
      indiceCor: disciplinas.length,
    });
    setNome("");
    setTipo("exatas");
    setNivel("medio");
    setShowForm(false);
    toast.success("Disciplina adicionada");
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      {/* Req 3: empilha em mobile (botões em linha cheia), lado a lado em sm+ */}
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">Minhas disciplinas</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Defina o que estudar e seu nível atual. A IA calibra os pesos e monta seu ciclo.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={async () => {
              await regenerar.mutateAsync();
              toast.success("Ciclo regenerado");
            }}
            disabled={disciplinas.length === 0 || regenerar.isPending}
            className="flex-1 sm:flex-none"
          >
            <Sparkles className="mr-2 h-4 w-4" /> Regenerar ciclo
          </Button>
          <Button onClick={() => setShowForm((v) => !v)} className="flex-1 sm:flex-none">
            <Plus className="mr-2 h-4 w-4" /> Adicionar disciplina
          </Button>
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={onCriar}
          className="mb-6 rounded-xl border border-border bg-card p-5 shadow-sm"
        >
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <Label htmlFor="nome">Nome da disciplina</Label>
              <Input
                id="nome"
                placeholder="Ex.: Matemática"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                autoFocus
                className="mt-1"
              />
            </div>
            <div>
              <Label>Tipo cognitivo</Label>
              <div className="mt-1 flex gap-1">
                {TIPOS.map((t) => (
                  <button
                    key={t.value}
                    type="button"
                    onClick={() => setTipo(t.value)}
                    className={`flex-1 rounded-md border px-3 py-2 text-xs font-medium transition-colors ${
                      tipo === t.value
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-4">
            <Label>Nível de conhecimento</Label>
            <div className="mt-1 flex flex-wrap gap-1">
              {NIVEIS.map((n) => (
                <button
                  key={n.value}
                  type="button"
                  onClick={() => setNivel(n.value)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                    nivel === n.value
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {n.label}
                </button>
              ))}
            </div>
          </div>

          {/* Preview do peso inicial removido — abstrai a complexidade matemática.
              O sistema continua calculando peso internamente via calibrarPesoInicial. */}

          <div className="mt-4 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setShowForm(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={criar.isPending}>
              Adicionar
            </Button>
          </div>
        </form>
      )}

      {isLoading ? (
        <div className="text-sm text-muted-foreground">Carregando…</div>
      ) : disciplinas.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card/50 p-10 text-center">
          <p className="text-sm text-muted-foreground">
            Nenhuma disciplina ainda. Adicione a primeira para gerar seu ciclo.
          </p>
        </div>
      ) : (
        <>
          <div className="grid gap-3 md:grid-cols-2">
            {disciplinas.map((d) => (
              <DisciplinaCard
                key={d.id}
                disciplina={d}
                onMudarNivel={(nv) => atualizarNivel.mutate({ id: d.id, nivel: nv })}
                onMudarInibir={(v) => atualizarInibir.mutate({ id: d.id, inibir: v })}
                onEditar={() => abrirEdicao(d)}
                onRemover={() => {
                  remover.mutate(d.id);
                  toast.message("Disciplina removida");
                }}
              />
            ))}
          </div>

          <div className="mt-10 flex justify-center border-t border-border pt-6">
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" size="sm">
                  <Trash2 className="mr-2 h-4 w-4" /> Excluir todas as disciplinas
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Excluir todas as disciplinas?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Esta ação removerá todas as suas {disciplinas.length} disciplinas ativas. O histórico
                    de sessões e revisões é preservado, mas o ciclo precisará ser recriado.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={async () => {
                      await excluirTodas.mutateAsync();
                      toast.success("Todas as disciplinas foram removidas");
                    }}
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  >
                    Excluir todas
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </>
      )}

      {/* Modal de edição de disciplina */}
      <Dialog open={!!editando} onOpenChange={(o) => !o && setEditando(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Editar disciplina</DialogTitle>
            <DialogDescription>
              Ajuste o nome, tipo cognitivo e nível. O peso será recalibrado.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="ed-nome">Nome</Label>
              <Input
                id="ed-nome"
                value={edNome}
                onChange={(e) => setEdNome(e.target.value)}
                className="mt-1"
              />
            </div>
            <div>
              <Label>Tipo cognitivo</Label>
              <div className="mt-1 flex gap-1">
                {TIPOS.map((t) => (
                  <button
                    key={t.value}
                    type="button"
                    onClick={() => setEdTipo(t.value)}
                    className={`flex-1 rounded-md border px-3 py-2 text-xs font-medium transition-colors ${
                      edTipo === t.value
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <Label>Nível de conhecimento</Label>
              <div className="mt-1 flex flex-wrap gap-1">
                {NIVEIS.map((n) => (
                  <button
                    key={n.value}
                    type="button"
                    onClick={() => setEdNivel(n.value)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                      edNivel === n.value
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {n.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter className="flex-col-reverse gap-2 sm:flex-row">
            <Button variant="ghost" onClick={() => setEditando(null)} className="w-full sm:w-auto">
              Cancelar
            </Button>
            <Button onClick={salvarEdicao} disabled={editar.isPending} className="w-full sm:w-auto">
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
