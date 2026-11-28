import { Logo } from "@/components/Logo";
import { useState } from "react";
import { Link } from "wouter";
import {
  Edit,
  Save,
  X,
  Award,
  Calendar,
  Building,
  GraduationCap,
  ArrowRight,
  Plus,
} from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageWave } from "@/components/layout/PageWave";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { getLoginUrl } from "@/const";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { StatusBadge } from "@/components/ui/StatusBadge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
const LEVEL_LABELS: Record<string, string> = {
  basico: "Básico",
  intermediario: "Intermediário",
  avancado: "Avançado",
};

const LEVEL_COLORS: Record<string, string> = {
  basico: "bg-blue-50 text-blue-700 border-blue-200",
  intermediario: "bg-amber-50 text-amber-700 border-amber-200",
  avancado: "bg-green-50 text-green-700 border-green-200",
};

export default function Profile() {
  const { isAuthenticated, loading } = useAuth();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [institution, setInstitution] = useState("");
  const [course, setCourse] = useState("");
  const [semester, setSemester] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [selectedSkillId, setSelectedSkillId] = useState("");
  const [selectedLevel, setSelectedLevel] = useState<
    "basico" | "intermediario" | "avancado"
  >("basico");

  const utils = trpc.useUtils();

  const { data: profileData, isLoading } = trpc.profile.get.useQuery(
    { userId: undefined },
    { enabled: isAuthenticated }
  );

  const { data: allSkills } = trpc.skills.list.useQuery();

  const updateMutation = trpc.profile.update.useMutation({
    onSuccess: () => {
      toast.success("Perfil atualizado!");
      setEditing(false);
      utils.profile.get.invalidate();
    },
    onError: err => toast.error(err.message),
  });

  const addSkillMutation = trpc.skills.addToProfile.useMutation({
    onSuccess: () => {
      toast.success("Competência adicionada!");
      utils.profile.get.invalidate();
      setSelectedSkillId("");
    },
    onError: err => toast.error(err.message),
  });

  const removeSkillMutation = trpc.skills.removeFromProfile.useMutation({
    onSuccess: () => {
      toast.success("Competência removida!");
      utils.profile.get.invalidate();
    },
  });

  const startEdit = () => {
    if (profileData?.isSelf) {
      const u = profileData.user;
      setName(u.name ?? "");
      setBio(u.bio ?? "");
      setInstitution(u.institution ?? "");
      setCourse(u.course ?? "");
      setSemester(u.semester?.toString() ?? "");
      setBirthDate(u.birthDate ?? "");
    }
    setEditing(true);
  };

  if (loading || isLoading) {
    return (
      <AppLayout>
        <div className="min-h-screen bg-muted flex items-center justify-center">
          <div className="w-8 h-8 border-3 border-brand-600 border-t-transparent rounded-full animate-spin" />
        </div>
      </AppLayout>
    );
  }

  if (!isAuthenticated) {
    return (
      <AppLayout>
        <div className="min-h-screen bg-muted flex items-center justify-center">
          <div className="text-center">
            <h2 className="text-xl font-bold text-foreground mb-2">
              Acesso Restrito
            </h2>
            <p className="text-muted-foreground text-sm mb-4">
              Faça login para ver seu perfil.
            </p>
            <a
              href={getLoginUrl()}
              className="inline-flex items-center gap-2 px-6 py-3 bg-brand-700 text-white rounded-full font-bold text-sm"
            >
              Entrar <ArrowRight className="w-4 h-4" />
            </a>
          </div>
        </div>
      </AppLayout>
    );
  }

  // Esta página mostra apenas o próprio perfil (dados completos só vêm com isSelf).
  const profile = profileData?.isSelf ? profileData.user : undefined;
  const userSkills = profileData?.skills ?? [];
  const projects = profileData?.projects;
  const initials =
    profile?.name
      ?.split(" ")
      .map(n => n[0])
      .slice(0, 2)
      .join("")
      .toUpperCase() ?? "U";

  const existingSkillIds = new Set(userSkills.map(s => s.skill.id));
  const availableSkills =
    allSkills?.filter(s => !existingSkillIds.has(s.id)) ?? [];

  return (
    <AppLayout>
      <div className="min-h-screen bg-muted">
        {/* Header */}
        <div className="bg-brand-700 pt-8 pb-24 relative overflow-hidden">
          <div className="container relative z-10">
            <h1 className="text-2xl font-extrabold text-white mb-1">
              Meu Perfil
            </h1>
            <p className="text-white/95 text-sm">
              Gerencie suas informações e competências
            </p>
          </div>
          <PageWave />
        </div>

        <div className="container max-w-4xl relative z-10 -mt-14 pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Profile Card */}
            <div className="lg:col-span-1">
              <div className="bg-white rounded-2xl border border-border p-6 text-center">
                <Avatar className="w-20 h-20 mx-auto mb-4 border-4 border-brand-500/20">
                  <AvatarFallback className="bg-brand-700 text-white text-2xl font-extrabold">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                {editing ? (
                  <div className="space-y-3 text-left">
                    <div>
                      <Label
                        htmlFor="nome"
                        className="text-xs font-bold text-foreground"
                      >
                        Nome
                      </Label>
                      <Input
                        id="nome"
                        value={name}
                        onChange={e => setName(e.target.value)}
                        className="rounded-xl border-border mt-1 text-sm"
                      />
                    </div>
                    <div>
                      <Label
                        htmlFor="bio"
                        className="text-xs font-bold text-foreground"
                      >
                        Bio
                      </Label>
                      <Textarea
                        id="bio"
                        value={bio}
                        onChange={e => setBio(e.target.value)}
                        className="rounded-xl border-border mt-1 text-sm min-h-[80px]"
                        placeholder="Conte um pouco sobre você..."
                      />
                    </div>
                    <div>
                      <Label
                        htmlFor="instituicao"
                        className="text-xs font-bold text-foreground"
                      >
                        Instituição
                      </Label>
                      <Input
                        id="instituicao"
                        value={institution}
                        onChange={e => setInstitution(e.target.value)}
                        className="rounded-xl border-border mt-1 text-sm"
                        placeholder="FATEC Pompéia"
                      />
                    </div>
                    <div>
                      <Label
                        htmlFor="curso"
                        className="text-xs font-bold text-foreground"
                      >
                        Curso
                      </Label>
                      <Input
                        id="curso"
                        value={course}
                        onChange={e => setCourse(e.target.value)}
                        className="rounded-xl border-border mt-1 text-sm"
                      />
                    </div>
                    <div>
                      <Label
                        htmlFor="semestre"
                        className="text-xs font-bold text-foreground"
                      >
                        Semestre
                      </Label>
                      <Input
                        id="semestre"
                        type="number"
                        min={1}
                        max={12}
                        value={semester}
                        onChange={e => setSemester(e.target.value)}
                        className="rounded-xl border-border mt-1 text-sm"
                      />
                    </div>
                    <div>
                      <Label
                        htmlFor="data-de-nascimento"
                        className="text-xs font-bold text-foreground"
                      >
                        Data de nascimento
                      </Label>
                      <Input
                        id="data-de-nascimento"
                        type="date"
                        value={birthDate}
                        max={new Date().toISOString().split("T")[0]}
                        onChange={e => setBirthDate(e.target.value)}
                        className="rounded-xl border-border mt-1 text-sm [color-scheme:light]"
                      />
                    </div>
                    <div className="flex gap-2 pt-2">
                      <Button
                        onClick={() =>
                          updateMutation.mutate({
                            name,
                            bio,
                            institution,
                            course,
                            semester: semester ? parseInt(semester) : undefined,
                            birthDate: birthDate || undefined,
                          })
                        }
                        disabled={updateMutation.isPending}
                        className="flex-1 bg-brand-700 hover:bg-brand-800 text-white rounded-xl text-sm font-bold"
                        size="sm"
                      >
                        <Save className="w-3.5 h-3.5 mr-1" />
                        {updateMutation.isPending ? "..." : "Salvar"}
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => setEditing(false)}
                        className="rounded-xl"
                        size="sm"
                        aria-label="Cancelar edição"
                      >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <h2 className="font-bold text-foreground text-lg">
                      {profile?.name ?? "—"}
                    </h2>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {profile?.email}
                    </p>
                    <span className="inline-flex items-center mt-2 px-2.5 py-1 rounded-full bg-secondary text-brand-700 text-xs font-bold border border-brand-500/20">
                      {profile?.role === "admin"
                        ? "Administrador"
                        : profile?.role === "professor"
                          ? "Professor"
                          : "Aluno"}
                    </span>
                    {profile?.bio && (
                      <p className="text-sm text-muted-foreground mt-3 text-left leading-relaxed">
                        {profile.bio}
                      </p>
                    )}
                    <div className="mt-4 space-y-2 text-left">
                      {profile?.institution && (
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Building className="w-3.5 h-3.5 text-brand-700" />
                          {profile.institution}
                        </div>
                      )}
                      {profile?.course && (
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <GraduationCap className="w-3.5 h-3.5 text-brand-700" />
                          {profile.course}
                          {profile.semester &&
                            ` · ${profile.semester}º semestre`}
                        </div>
                      )}
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Calendar className="w-3.5 h-3.5 text-brand-700" />
                        Membro desde{" "}
                        {new Date(
                          profile?.createdAt ?? Date.now()
                        ).toLocaleDateString("pt-BR", {
                          month: "long",
                          year: "numeric",
                        })}
                      </div>
                      {profile?.birthDate && (
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Calendar className="w-3.5 h-3.5 text-brand-700" />
                          Nascimento:{" "}
                          {new Date(
                            profile.birthDate + "T12:00:00Z"
                          ).toLocaleDateString("pt-BR")}
                        </div>
                      )}
                    </div>
                    <Button
                      onClick={startEdit}
                      variant="outline"
                      className="w-full mt-4 rounded-xl border-border text-sm font-semibold"
                      size="sm"
                    >
                      <Edit className="w-3.5 h-3.5 mr-2" /> Editar Perfil
                    </Button>
                  </>
                )}
              </div>
            </div>

            {/* Right Column */}
            <div className="lg:col-span-2 space-y-6">
              {/* Skills */}
              <div className="bg-white rounded-2xl border border-border p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-bold text-foreground text-base">
                    Competências
                  </h3>
                  <span className="text-xs text-muted-foreground">
                    {userSkills.length} cadastradas
                  </span>
                </div>

                {/* Add Skill */}
                <div className="flex gap-2 mb-4">
                  <Select
                    value={selectedSkillId}
                    onValueChange={setSelectedSkillId}
                  >
                    <SelectTrigger
                      aria-label="Competência"
                      className="flex-1 rounded-xl border-border text-sm"
                    >
                      <SelectValue placeholder="Selecionar competência..." />
                    </SelectTrigger>
                    <SelectContent>
                      {availableSkills.map(s => (
                        <SelectItem key={s.id} value={String(s.id)}>
                          {s.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select
                    value={selectedLevel}
                    onValueChange={v =>
                      setSelectedLevel(v as typeof selectedLevel)
                    }
                  >
                    <SelectTrigger
                      aria-label="Nível"
                      className="w-36 rounded-xl border-border text-sm"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="basico">Básico</SelectItem>
                      <SelectItem value="intermediario">
                        Intermediário
                      </SelectItem>
                      <SelectItem value="avancado">Avançado</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button
                    onClick={() => {
                      if (selectedSkillId) {
                        addSkillMutation.mutate({
                          skillId: parseInt(selectedSkillId),
                          level: selectedLevel,
                        });
                      }
                    }}
                    disabled={!selectedSkillId || addSkillMutation.isPending}
                    className="bg-brand-700 hover:bg-brand-800 text-white rounded-xl"
                    size="sm"
                    aria-label="Adicionar competência ao perfil"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                  </Button>
                </div>

                {userSkills.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    Nenhuma competência cadastrada ainda.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {userSkills.map(({ skill, userSkill }) => (
                      <div
                        key={skill.id}
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold border ${LEVEL_COLORS[userSkill.level]}`}
                      >
                        <Award className="w-3 h-3" />
                        {skill.name}
                        <span className="opacity-70">
                          · {LEVEL_LABELS[userSkill.level]}
                        </span>
                        <button
                          onClick={() =>
                            removeSkillMutation.mutate({ skillId: skill.id })
                          }
                          className="ml-1 hover:opacity-100 opacity-50 transition-opacity"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Projects */}
              <div className="bg-white rounded-2xl border border-border p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-bold text-foreground text-base">
                    Histórico de Projetos
                  </h3>
                </div>

                {!projects ||
                (Array.isArray(projects)
                  ? projects.length === 0
                  : projects.owned.length === 0 &&
                    projects.memberOf.length === 0) ? (
                  <div className="text-center py-6">
                    <p className="text-sm text-muted-foreground mb-3">
                      Você ainda não participa de nenhum projeto.
                    </p>
                    <Link href="/projetos">
                      <button className="inline-flex items-center gap-2 text-sm font-bold text-brand-700 hover:text-brand-800">
                        Explorar Projetos <ArrowRight className="w-4 h-4" />
                      </button>
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {projects &&
                      "owned" in projects &&
                      projects.owned.map(project => (
                        <Link key={project.id} href={`/projetos/${project.id}`}>
                          <div className="flex items-center justify-between p-3 rounded-xl hover:bg-muted transition-colors group cursor-pointer">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-lg bg-secondary flex items-center justify-center">
                                <Logo className="w-4 h-4 text-brand-700" />
                              </div>
                              <div>
                                <p className="text-sm font-bold text-foreground group-hover:text-brand-800 line-clamp-1">
                                  {project.title}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {project.thematicArea} · Responsável
                                </p>
                              </div>
                            </div>
                            <StatusBadge status={project.status} />
                          </div>
                        </Link>
                      ))}
                    {projects &&
                      "memberOf" in projects &&
                      projects.memberOf.map(project => (
                        <Link key={project.id} href={`/projetos/${project.id}`}>
                          <div className="flex items-center justify-between p-3 rounded-xl hover:bg-muted transition-colors group cursor-pointer">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center">
                                <Logo className="w-4 h-4 text-muted-foreground" />
                              </div>
                              <div>
                                <p className="text-sm font-bold text-foreground group-hover:text-brand-800 line-clamp-1">
                                  {project.title}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {project.thematicArea} · Membro
                                </p>
                              </div>
                            </div>
                            <StatusBadge status={project.status} />
                          </div>
                        </Link>
                      ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
