import { Logo } from "@cliente/componentes/Logo";
import { useState } from "react";
import { Link } from "wouter";
import {
  Edit, Save, X,  Award, Calendar,
  Building, GraduationCap, ArrowRight, Plus, Link2, Eye
} from "lucide-react";
import { AppLayout } from "@cliente/componentes/layout/AppLayout";
import { trpc } from "@cliente/biblioteca/trpc";
import { useAuth } from "@cliente/funcionalidades/autenticacao/useAuth";
import { getLoginUrl } from "@cliente/const";
import { Button } from "@cliente/componentes/ui/button";
import { Input } from "@cliente/componentes/ui/input";
import { Switch } from "@cliente/componentes/ui/switch";
import { Textarea } from "@cliente/componentes/ui/textarea";
import { Label } from "@cliente/componentes/ui/label";
import { Avatar, AvatarFallback } from "@cliente/componentes/ui/avatar";
import { StatusBadge } from "@cliente/componentes/ui/StatusBadge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@cliente/componentes/ui/select";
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
  const [orcid, setOrcid] = useState("");
  const [lattesUrl, setLattesUrl] = useState("");
  const [researchGateUrl, setResearchGateUrl] = useState("");
  const [publicProfile, setPublicProfile] = useState(true);
  const [weeklyDigestEnabled, setWeeklyDigestEnabled] = useState(true);
  const [selectedSkillId, setSelectedSkillId] = useState("");
  const [selectedLevel, setSelectedLevel] = useState<"basico" | "intermediario" | "avancado">("basico");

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
    onError: (err) => toast.error(err.message),
  });

  const addSkillMutation = trpc.skills.addToProfile.useMutation({
    onSuccess: () => {
      toast.success("Competência adicionada!");
      utils.profile.get.invalidate();
      setSelectedSkillId("");
    },
    onError: (err) => toast.error(err.message),
  });

  const removeSkillMutation = trpc.skills.removeFromProfile.useMutation({
    onSuccess: () => {
      toast.success("Competência removida!");
      utils.profile.get.invalidate();
    },
  });

  const startEdit = () => {
    if (profileData?.user) {
      setName(profileData.user.name ?? "");
      setBio(profileData.user.bio ?? "");
      setInstitution(profileData.user.institution ?? "");
      setCourse(profileData.user.course ?? "");
      setSemester(profileData.user.semester?.toString() ?? "");
      setBirthDate(profileData.user.birthDate ?? "");
      setOrcid(profileData.user.orcid ?? "");
      setLattesUrl(profileData.user.lattesUrl ?? "");
      setResearchGateUrl(profileData.user.researchGateUrl ?? "");
      setPublicProfile(profileData.user.publicProfile ?? true);
      setWeeklyDigestEnabled(profileData.user.weeklyDigestEnabled ?? true);
    }
    setEditing(true);
  };

  if (loading || isLoading) {
    return (
      <AppLayout>
        <div className="min-h-screen bg-background flex items-center justify-center">
          <div className="w-8 h-8 border-3 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      </AppLayout>
    );
  }

  if (!isAuthenticated) {
    return (
      <AppLayout>
        <div className="min-h-screen bg-background flex items-center justify-center">
          <div className="text-center">
            <h2 className="text-xl font-700 text-foreground mb-2">Acesso restrito</h2>
            <p className="text-muted-foreground text-sm mb-4">Faça login para ver seu perfil.</p>
            <a href={getLoginUrl()} className="inline-flex items-center gap-2 px-6 py-3 bg-primary text-white rounded-full font-700 text-sm">
              Entrar <ArrowRight className="w-4 h-4" />
            </a>
          </div>
        </div>
      </AppLayout>
    );
  }

  const profile = profileData?.user;
  const userSkills = profileData?.skills ?? [];
  const projects = profileData?.projects;
  const initials = profile?.name?.split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase() ?? "U";

  const existingSkillIds = new Set(userSkills.map((s) => s.skill.id));
  const availableSkills = allSkills?.filter((s) => !existingSkillIds.has(s.id)) ?? [];

  return (
    <AppLayout>
      <div className="min-h-screen bg-background">
        {/* Header */}
        <div className="bg-primary pt-8 pb-24 relative overflow-hidden">
          <div className="container relative z-10">
            <h1 className="text-2xl font-800 text-white mb-1">Meu Perfil</h1>
            <p className="text-white/70 text-sm">Gerencie suas informações e competências</p>
          </div>
          <div className="absolute bottom-0 left-0 w-full">
            <svg viewBox="0 0 1440 60" preserveAspectRatio="none" className="w-full h-10 text-background">
              <path d="M0,30 C360,60 1080,0 1440,30 L1440,60 L0,60 Z" fill="currentColor" />
            </svg>
          </div>
        </div>

        <div className="container max-w-4xl -mt-14 pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Profile Card */}
            <div className="lg:col-span-1">
              <div className="bg-white rounded-2xl border border-border p-6 text-center">
                <Avatar className="w-20 h-20 mx-auto mb-4 border-4 border-primary/20">
                  <AvatarFallback className="bg-primary text-white text-2xl font-800">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                {editing ? (
                  <div className="space-y-3 text-left">
                    <div>
                      <Label className="text-xs font-700 text-foreground">Nome</Label>
                      <Input value={name} onChange={(e) => setName(e.target.value)} className="rounded-xl border-border mt-1 text-sm" />
                    </div>
                    <div>
                      <Label className="text-xs font-700 text-foreground">Bio</Label>
                      <Textarea value={bio} onChange={(e) => setBio(e.target.value)} className="rounded-xl border-border mt-1 text-sm min-h-[80px]" placeholder="Conte um pouco sobre você..." />
                    </div>
                    <div>
                      <Label className="text-xs font-700 text-foreground">Instituição</Label>
                      <Input value={institution} onChange={(e) => setInstitution(e.target.value)} className="rounded-xl border-border mt-1 text-sm" placeholder="FATEC Pompéia" />
                    </div>
                    <div>
                      <Label className="text-xs font-700 text-foreground">Curso</Label>
                      <Input value={course} onChange={(e) => setCourse(e.target.value)} className="rounded-xl border-border mt-1 text-sm" />
                    </div>
                    <div>
                      <Label className="text-xs font-700 text-foreground">Semestre</Label>
                      <Input type="number" min={1} max={12} value={semester} onChange={(e) => setSemester(e.target.value)} className="rounded-xl border-border mt-1 text-sm" />
                    </div>
                    <div>
                      <Label className="text-xs font-700 text-foreground">Data de nascimento</Label>
                      <Input type="date" value={birthDate} max={new Date().toISOString().split("T")[0]} onChange={(e) => setBirthDate(e.target.value)} className="rounded-xl border-border mt-1 text-sm [color-scheme:light]" />
                    </div>
                    <div>
                      <Label className="text-xs font-700 text-foreground">ORCID</Label>
                      <Input value={orcid} onChange={(e) => setOrcid(e.target.value)} className="rounded-xl border-border mt-1 text-sm" placeholder="0000-0000-0000-0000" />
                    </div>
                    <div>
                      <Label className="text-xs font-700 text-foreground">Currículo Lattes</Label>
                      <Input value={lattesUrl} onChange={(e) => setLattesUrl(e.target.value)} className="rounded-xl border-border mt-1 text-sm" placeholder="https://lattes.cnpq.br/..." />
                    </div>
                    <div>
                      <Label className="text-xs font-700 text-foreground">ResearchGate</Label>
                      <Input value={researchGateUrl} onChange={(e) => setResearchGateUrl(e.target.value)} className="rounded-xl border-border mt-1 text-sm" placeholder="https://www.researchgate.net/..." />
                    </div>
                    <div className="rounded-xl border border-border bg-background p-3 space-y-3">
                      <label className="flex items-center justify-between gap-3">
                        <span>
                          <span className="block text-sm font-700 text-foreground">Perfil público</span>
                          <span className="block text-xs text-muted-foreground">Exibir em pesquisadores e orientadores.</span>
                        </span>
                        <Switch checked={publicProfile} onCheckedChange={setPublicProfile} />
                      </label>
                      <label className="flex items-center justify-between gap-3">
                        <span>
                          <span className="block text-sm font-700 text-foreground">Resumo semanal</span>
                          <span className="block text-xs text-muted-foreground">Receber digest de projetos e avisos.</span>
                        </span>
                        <Switch checked={weeklyDigestEnabled} onCheckedChange={setWeeklyDigestEnabled} />
                      </label>
                    </div>
                    <div className="flex gap-2 pt-2">
                      <Button
                        onClick={() => updateMutation.mutate({
                          name,
                          bio,
                          institution,
                          course,
                          semester: semester ? parseInt(semester) : undefined,
                          birthDate: birthDate || undefined,
                          orcid: orcid || null,
                          lattesUrl: lattesUrl || null,
                          researchGateUrl: researchGateUrl || null,
                          publicProfile,
                          weeklyDigestEnabled,
                        })}
                        disabled={updateMutation.isPending}
                        className="flex-1 bg-primary hover:bg-primary/90 text-white rounded-xl text-sm font-700"
                        size="sm"
                      >
                        <Save className="w-3.5 h-3.5 mr-1" />
                        {updateMutation.isPending ? "..." : "Salvar"}
                      </Button>
                      <Button variant="outline" onClick={() => setEditing(false)} className="rounded-xl" size="sm">
                        <X className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <h2 className="font-700 text-foreground text-lg">{profile?.name ?? "—"}</h2>
                    <p className="text-xs text-muted-foreground mt-0.5">{profile?.email}</p>
                    <span className="inline-flex items-center mt-2 px-2.5 py-1 rounded-full bg-secondary text-primary text-xs font-700 border border-primary/20">
                      {profile?.role === "admin" ? "Administrador" : profile?.role === "professor" ? "Professor" : "Aluno"}
                    </span>
                    {profile?.bio && (
                      <p className="text-sm text-muted-foreground mt-3 text-left leading-relaxed">{profile.bio}</p>
                    )}
                    <div className="mt-4 space-y-2 text-left">
                      {profile?.institution && (
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Building className="w-3.5 h-3.5 text-primary" />
                          {profile.institution}
                        </div>
                      )}
                      {profile?.course && (
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <GraduationCap className="w-3.5 h-3.5 text-primary" />
                          {profile.course}
                          {profile.semester && ` · ${profile.semester}º semestre`}
                        </div>
                      )}
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Calendar className="w-3.5 h-3.5 text-primary" />
                        Membro desde {new Date(profile?.createdAt ?? Date.now()).toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}
                      </div>
                      {profile?.birthDate && (
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Calendar className="w-3.5 h-3.5 text-primary" />
                          Nascimento: {new Date(profile.birthDate + "T12:00:00Z").toLocaleDateString("pt-BR")}
                        </div>
                      )}
                      {profile?.orcid && (
                        <a
                          href={`https://orcid.org/${profile.orcid}`}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-2 text-xs text-muted-foreground hover:text-primary"
                        >
                          <Link2 className="w-3.5 h-3.5 text-primary" />
                          ORCID: {profile.orcid}
                        </a>
                      )}
                      {profile?.lattesUrl && (
                        <a
                          href={profile.lattesUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-2 text-xs text-muted-foreground hover:text-primary"
                        >
                          <Link2 className="w-3.5 h-3.5 text-primary" />
                          Currículo Lattes
                        </a>
                      )}
                      {profile?.researchGateUrl && (
                        <a
                          href={profile.researchGateUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-2 text-xs text-muted-foreground hover:text-primary"
                        >
                          <Link2 className="w-3.5 h-3.5 text-primary" />
                          ResearchGate
                        </a>
                      )}
                    </div>
                    <div className="mt-4 rounded-xl border border-border bg-background p-3 text-left">
                      <p className="flex items-center gap-2 text-xs font-800 text-foreground">
                        <Eye className="h-3.5 w-3.5 text-primary" />
                        {profile?.publicProfile ? "Perfil público ativo" : "Perfil público oculto"}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {profile?.weeklyDigestEnabled ? "Resumo semanal habilitado" : "Resumo semanal desativado"}
                      </p>
                      {profile?.publicProfile && (profile.role === "professor" || profile.role === "admin") && (
                        <Link
                          href={`/pesquisadores/${profile.id}`}
                          className="mt-2 inline-flex text-xs font-800 text-primary hover:text-primary/90"
                        >
                          Ver perfil público
                        </Link>
                      )}
                    </div>
                    <Button
                      onClick={startEdit}
                      variant="outline"
                      className="w-full mt-4 rounded-xl border-border text-sm font-600"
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
                  <h3 className="font-700 text-foreground text-base">Competências</h3>
                  <span className="text-xs text-muted-foreground">{userSkills.length} registadas</span>
                </div>

                {/* Add Skill */}
                <div className="flex gap-2 mb-4">
                  <Select value={selectedSkillId} onValueChange={setSelectedSkillId}>
                    <SelectTrigger className="flex-1 rounded-xl border-border text-sm">
                      <SelectValue placeholder="Selecionar competência..." />
                    </SelectTrigger>
                    <SelectContent>
                      {availableSkills.map((s) => (
                        <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select value={selectedLevel} onValueChange={(v) => setSelectedLevel(v as typeof selectedLevel)}>
                    <SelectTrigger className="w-36 rounded-xl border-border text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="basico">Básico</SelectItem>
                      <SelectItem value="intermediario">Intermediário</SelectItem>
                      <SelectItem value="avancado">Avançado</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button
                    onClick={() => {
                      if (selectedSkillId) {
                        addSkillMutation.mutate({ skillId: parseInt(selectedSkillId), level: selectedLevel });
                      }
                    }}
                    disabled={!selectedSkillId || addSkillMutation.isPending}
                    className="bg-primary hover:bg-primary/90 text-white rounded-xl"
                    size="sm"
                  >
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>

                {userSkills.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">Nenhuma competência cadastrada ainda.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {userSkills.map(({ skill, userSkill }) => (
                      <div
                        key={skill.id}
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-700 border ${LEVEL_COLORS[userSkill.level]}`}
                      >
                        <Award className="w-3 h-3" />
                        {skill.name}
                        <span className="opacity-70">· {LEVEL_LABELS[userSkill.level]}</span>
                        <button
                          onClick={() => removeSkillMutation.mutate({ skillId: skill.id })}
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
                  <h3 className="font-700 text-foreground text-base">Histórico de Projetos</h3>
                </div>

                {(!projects || (Array.isArray(projects) ? projects.length === 0 : projects.owned.length === 0 && projects.memberOf.length === 0)) ? (
                  <div className="text-center py-6">
                    <p className="text-sm text-muted-foreground mb-3">Você ainda não participa de nenhum projeto.</p>
                    <Link href="/projetos">
                      <button className="inline-flex items-center gap-2 text-sm font-700 text-primary hover:text-primary/90">
                        Explorar Projetos <ArrowRight className="w-4 h-4" />
                      </button>
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {projects && 'owned' in projects && projects.owned.map((project) => (
                      <Link key={project.id} href={`/projetos/${project.id}`}>
                        <div className="flex items-center justify-between p-3 rounded-xl hover:bg-background transition-colors group cursor-pointer">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-lg bg-secondary flex items-center justify-center">
                              <Logo className="w-4 h-4 text-primary" />
                            </div>
                            <div>
                              <p className="text-sm font-700 text-foreground group-hover:text-primary line-clamp-1">{project.title}</p>
                              <p className="text-xs text-muted-foreground">{project.thematicArea} · Responsável</p>
                            </div>
                          </div>
                          <StatusBadge status={project.status} />
                        </div>
                      </Link>
                    ))}
                    {projects && 'memberOf' in projects && projects.memberOf.map((project) => (
                      <Link key={project.id} href={`/projetos/${project.id}`}>
                        <div className="flex items-center justify-between p-3 rounded-xl hover:bg-background transition-colors group cursor-pointer">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center">
                              <Logo className="w-4 h-4 text-muted-foreground" />
                            </div>
                            <div>
                              <p className="text-sm font-700 text-foreground group-hover:text-primary line-clamp-1">{project.title}</p>
                              <p className="text-xs text-muted-foreground">{project.thematicArea} · Membro</p>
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
