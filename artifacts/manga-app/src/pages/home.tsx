import { useState, useRef } from "react";
import {
  useSearchManga, useGetMangaChapters, useDownloadMangaChapter,
  useAnalyzeManga, useGenerateMangaScript, useGenerateMangaVideo,
  useVerifyGeminiCookies, useParseCookies,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Loader2, Search, Download, BrainCircuit, Mic, Film, Play,
  CheckCircle2, ChevronLeft, Settings, AlertCircle, Key,
  Trash2, ShieldCheck, ShieldX, ClipboardPaste, Globe, XCircle
} from "lucide-react";
import type { MangaResult, MangaChapter, MangaAnalysis, ScriptItem, MangaScript } from "@workspace/api-client-react";

// ─── cookie storage helpers ───────────────────────────────────────────────
const STORAGE_KEY = "manga2video_cookies";
function loadCookies() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}"); }
  catch { return {}; }
}
function saveCookies(obj: Record<string, string>) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(obj));
}

// ─── step config ──────────────────────────────────────────────────────────
const STEPS = [
  { num: 1, title: "اختيار الفصل",           icon: Search      },
  { num: 2, title: "تحميل الصور",            icon: Download    },
  { num: 3, title: "تحليل الذكاء الاصطناعي", icon: BrainCircuit },
  { num: 4, title: "كتابة السيناريو",         icon: Mic         },
  { num: 5, title: "إنتاج الفيديو",          icon: Film        },
];

export default function Home() {
  // ── workflow state ─────────────────────────────────────────────────────
  const [step, setStep]   = useState(1);
  const [title, setTitle] = useState("");
  const [directUrl, setDirectUrl] = useState("");
  const [results, setResults]     = useState<MangaResult[]>([]);
  const [selectedManga, setSelectedManga] = useState<string | null>(null);
  const [chapters, setChapters]   = useState<MangaChapter[]>([]);
  const [chapterUrl, setChapterUrl] = useState<string | null>(null);
  const [images, setImages]       = useState<string[]>([]);
  const [analysis, setAnalysis]   = useState<MangaAnalysis | null>(null);
  const [script, setScript]       = useState<MangaScript | null>(null);
  const [scriptItems, setScriptItems] = useState<ScriptItem[]>([]);
  const [videoPath, setVideoPath] = useState<string | null>(null);

  // ── cookie state ───────────────────────────────────────────────────────
  const [cookies, setCookies] = useState<Record<string, string>>(loadCookies);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [rawPaste, setRawPaste]   = useState("");
  const [verifyStatus, setVerifyStatus] = useState<{valid: boolean; message: string} | null>(null);
  const [parseError, setParseError] = useState("");

  const psid   = cookies["__Secure-1PSID"] || cookies["psid"] || "";
  const psidts = cookies["__Secure-1PSIDTS"] || cookies["psidts"] || "";
  const hasCreds = !!psid;

  const updateCookies = (updated: Record<string, string>) => {
    setCookies(updated);
    saveCookies(updated);
  };
  const clearAllCookies = () => {
    updateCookies({});
    setVerifyStatus(null);
  };

  // ── mutations ──────────────────────────────────────────────────────────
  const searchM   = useSearchManga();
  const chaptersM = useGetMangaChapters();
  const downloadM = useDownloadMangaChapter();
  const analyzeM  = useAnalyzeManga();
  const scriptM   = useGenerateMangaScript();
  const videoM    = useGenerateMangaVideo();
  const verifyM   = useVerifyGeminiCookies();
  const parseM    = useParseCookies();

  // ── handlers ──────────────────────────────────────────────────────────
  const handleSearch = () => {
    if (!title) return;
    searchM.mutate({ data: { title } }, {
      onSuccess: (d) => setResults(Array.isArray(d) ? d : []),
    });
  };

  const handleSelectManga = (url: string) => {
    setSelectedManga(url);
    chaptersM.mutate({ data: { url } }, {
      onSuccess: (d) => setChapters(Array.isArray(d) ? d : []),
    });
  };

  const goToDownload = (url: string) => { setChapterUrl(url); setStep(2); };

  const handleDownload = () => {
    if (!chapterUrl) return;
    downloadM.mutate({ data: { url: chapterUrl } }, {
      onSuccess: (d) => { setImages(Array.isArray(d) ? d : []); setStep(3); },
    });
  };

  const handleAnalyze = () => {
    if (!images.length) return;
    analyzeM.mutate({ data: { images, language: "ar", psid, psidts } }, {
      onSuccess: (d) => { setAnalysis(d); setStep(4); },
    });
  };

  const handleScript = () => {
    if (!images.length) return;
    scriptM.mutate({ data: { images, language: "ar", psid, psidts } }, {
      onSuccess: (d) => { setScript(d); setScriptItems(d.script || []); setStep(5); },
    });
  };

  const updateItem = (i: number, k: keyof ScriptItem, v: any) => {
    const next = [...scriptItems];
    next[i] = { ...next[i], [k]: v };
    setScriptItems(next);
  };

  const handleVideo = () => {
    if (!scriptItems.length || !images.length) return;
    videoM.mutate({ data: { script: scriptItems, images, language: "ar" } }, {
      onSuccess: (d) => { if (d.video_path) setVideoPath(d.video_path); },
    });
  };

  // ── cookie actions ─────────────────────────────────────────────────────
  const handleParseCookies = () => {
    if (!rawPaste.trim()) return;
    setParseError("");
    parseM.mutate({ data: { raw: rawPaste } }, {
      onSuccess: (d: any) => {
        if (d && Object.keys(d).length > 0) {
          updateCookies({ ...cookies, ...d });
          setRawPaste("");
        } else {
          setParseError("لم يتم العثور على كوكيز Gemini في النص المُلصق.");
        }
      },
      onError: () => setParseError("فشل استخراج الكوكيز."),
    });
  };

  const handleVerify = () => {
    setVerifyStatus(null);
    verifyM.mutate({ data: { psid, psidts } }, {
      onSuccess: (d: any) => setVerifyStatus({ valid: d.valid, message: d.message }),
      onError: () => setVerifyStatus({ valid: false, message: "فشل الاتصال بالسيرفر" }),
    });
  };

  // ─────────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-background text-foreground" dir="rtl">
      {/* ── HEADER ── */}
      <header className="border-b border-border/50 bg-card/50 backdrop-blur-md sticky top-0 z-50">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-primary flex items-center justify-center">
              <Play className="w-5 h-5 text-white fill-current" />
            </div>
            <h1 className="text-xl font-bold text-white">Manga<span className="text-primary">2</span>Video</h1>
          </div>

          <div className="flex items-center gap-3">
            {hasCreds
              ? <span className="hidden sm:flex items-center gap-1.5 text-green-400 text-sm"><Key className="w-4 h-4" />Gemini متصل</span>
              : <span className="hidden sm:flex items-center gap-1.5 text-yellow-400 text-sm"><AlertCircle className="w-4 h-4" />كوكيز مطلوبة</span>
            }

            {/* ── COOKIE DIALOG ── */}
            <Dialog open={settingsOpen} onOpenChange={(o) => { setSettingsOpen(o); if (o) setVerifyStatus(null); }}>
              <DialogTrigger asChild>
                <Button variant="outline" size="sm" className="gap-2">
                  <Settings className="w-4 h-4" />إدارة كوكيز Gemini
                </Button>
              </DialogTrigger>
              <DialogContent dir="rtl" className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle className="text-xl font-black">إدارة كوكيز Gemini</DialogTitle>
                  <DialogDescription>
                    الصق كوكيزك (Netscape أو أي صيغة) وسيتم استخراج البيانات المهمة تلقائياً.
                  </DialogDescription>
                </DialogHeader>

                <div className="space-y-5 py-2">
                  {/* ── PASTE BOX ── */}
                  <div className="space-y-2">
                    <Label className="font-bold flex items-center gap-2">
                      <ClipboardPaste className="w-4 h-4 text-primary" />
                      لصق الكوكيز (كما هي)
                    </Label>
                    <Textarea
                      dir="ltr"
                      rows={7}
                      className="font-mono text-xs bg-muted border-border resize-none"
                      placeholder={"# Netscape HTTP Cookie File\n.google.com  TRUE  /  TRUE  1814857852  __Secure-1PSID  g.a000-...\n\nأو الصق الكوكيز بأي صيغة..."}
                      value={rawPaste}
                      onChange={(e) => { setRawPaste(e.target.value); setParseError(""); }}
                    />
                    {parseError && (
                      <p className="text-xs text-red-400 flex items-center gap-1"><XCircle className="w-3 h-3" />{parseError}</p>
                    )}
                    <Button
                      className="w-full font-bold"
                      onClick={handleParseCookies}
                      disabled={!rawPaste.trim() || parseM.isPending}
                    >
                      {parseM.isPending ? <><Loader2 className="w-4 h-4 ml-2 animate-spin" />جاري الاستخراج...</> : "استخراج الكوكيز تلقائياً"}
                    </Button>
                  </div>

                  {/* ── CURRENT COOKIES ── */}
                  {hasCreds && (
                    <div className="border border-border/50 bg-muted/30 p-4 space-y-3">
                      <p className="text-sm font-bold text-foreground">الكوكيز المحفوظة:</p>
                      {[
                        ["__Secure-1PSID", psid],
                        ["__Secure-1PSIDTS", psidts],
                      ].filter(([, v]) => v).map(([k, v]) => (
                        <div key={k} className="space-y-1">
                          <Label className="text-xs text-muted-foreground font-mono">{k}</Label>
                          <div className="flex gap-2 items-center">
                            <Input dir="ltr" readOnly value={v} className="font-mono text-xs bg-background flex-1 h-8" />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* ── MANUAL ENTRY ── */}
                  <details className="group">
                    <summary className="cursor-pointer text-sm text-muted-foreground hover:text-foreground font-bold select-none list-none flex items-center gap-2">
                      <span className="text-primary">+</span> إدخال يدوي (اختياري)
                    </summary>
                    <div className="mt-3 space-y-3 border border-border/50 p-3 bg-muted/20">
                      <div className="space-y-1">
                        <Label className="text-xs font-bold font-mono">__Secure-1PSID</Label>
                        <Input dir="ltr"
                          placeholder="g.a000-..."
                          value={cookies["__Secure-1PSID"] || ""}
                          onChange={(e) => updateCookies({ ...cookies, "__Secure-1PSID": e.target.value })}
                          className="font-mono text-xs bg-background"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs font-bold font-mono">__Secure-1PSIDTS <span className="text-muted-foreground font-normal">(اختياري)</span></Label>
                        <Input dir="ltr"
                          placeholder="g.a000-..."
                          value={cookies["__Secure-1PSIDTS"] || ""}
                          onChange={(e) => updateCookies({ ...cookies, "__Secure-1PSIDTS": e.target.value })}
                          className="font-mono text-xs bg-background"
                        />
                      </div>
                    </div>
                  </details>

                  {/* ── VERIFY / STATUS ── */}
                  <div className="flex items-center gap-3">
                    <Button
                      variant="outline" className="flex-1 gap-2"
                      onClick={handleVerify}
                      disabled={!hasCreds || verifyM.isPending}
                    >
                      {verifyM.isPending
                        ? <><Loader2 className="w-4 h-4 animate-spin" />جاري الفحص...</>
                        : <><ShieldCheck className="w-4 h-4" />فحص الكوكيز</>}
                    </Button>
                    <Button
                      variant="destructive" size="icon"
                      onClick={clearAllCookies}
                      disabled={!hasCreds}
                      title="حذف جميع الكوكيز"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>

                  {verifyStatus && (
                    <div className={`flex items-start gap-3 p-3 border text-sm ${verifyStatus.valid ? "bg-green-500/10 border-green-500/30 text-green-400" : "bg-red-500/10 border-red-500/30 text-red-400"}`}>
                      {verifyStatus.valid
                        ? <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5" />
                        : <ShieldX className="w-5 h-5 shrink-0 mt-0.5" />}
                      <div>
                        <p className="font-bold">{verifyStatus.valid ? "الكوكيز صحيحة وتعمل" : "الكوكيز غير صحيحة"}</p>
                        <p className="text-xs opacity-80 mt-0.5">{verifyStatus.message}</p>
                      </div>
                    </div>
                  )}

                  {/* ── HOW TO GET COOKIES ── */}
                  <div className="bg-muted/40 border border-border/50 p-4 text-sm space-y-1 text-muted-foreground">
                    <p className="font-bold text-foreground mb-2">كيف تحصل على الكوكيز:</p>
                    <p>١. افتح <span dir="ltr" className="font-mono">gemini.google.com</span> وسجّل الدخول</p>
                    <p>٢. اضغط <span className="font-mono">F12</span> ← تبويب Application ← Storage ← Cookies</p>
                    <p>٣. يمكنك تصدير الكوكيز كملف Netscape باستخدام إضافة "EditThisCookie" أو "Cookie-Editor"</p>
                    <p>٤. الصق المحتوى بالكامل في الحقل أعلاه</p>
                  </div>
                </div>

                <DialogFooter>
                  <Button onClick={() => setSettingsOpen(false)} className="font-bold px-8">إغلاق</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            <Badge variant="outline" className="font-mono text-xs text-muted-foreground">V 2.0</Badge>
          </div>
        </div>
      </header>

      {/* ── BANNER ── */}
      {!hasCreds && (
        <div className="bg-yellow-500/10 border-b border-yellow-500/30 px-4 py-2.5">
          <div className="container mx-auto flex items-center gap-3 text-yellow-400 text-sm">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>ميزات Gemini AI تحتاج كوكيز للعمل.{" "}
              <button className="underline font-bold" onClick={() => setSettingsOpen(true)}>أضفها الآن</button>
            </span>
          </div>
        </div>
      )}

      <main className="container mx-auto px-4 py-8 max-w-6xl flex gap-8 flex-col lg:flex-row">
        {/* ── SIDEBAR ── */}
        <aside className="w-full lg:w-60 shrink-0">
          <nav className="flex flex-row lg:flex-col gap-1.5 overflow-x-auto pb-4 lg:pb-0">
            {STEPS.map(({ num, title: t, icon: Icon }) => {
              const isActive = step === num;
              const isPast   = step > num;
              return (
                <button key={num}
                  className={`flex items-center gap-3 p-3.5 text-start transition-all min-w-[170px] lg:min-w-0 border-r-4 ${
                    isActive ? "bg-primary/10 border-primary text-primary"
                    : isPast  ? "border-transparent text-muted-foreground hover:bg-card/50"
                    : "border-transparent text-muted-foreground/40 opacity-40 cursor-not-allowed"
                  }`}
                  onClick={() => isPast && setStep(num)}
                  disabled={!isPast && !isActive}
                >
                  <div className={`w-7 h-7 flex items-center justify-center shrink-0 ${isActive ? "bg-primary text-white" : isPast ? "bg-primary/20 text-primary" : "bg-muted"}`}>
                    {isPast ? <CheckCircle2 className="w-4 h-4" /> : <Icon className="w-4 h-4" />}
                  </div>
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider opacity-60">الخطوة {num}</div>
                    <div className="font-bold text-sm">{t}</div>
                  </div>
                </button>
              );
            })}
          </nav>

          {/* Sources badge */}
          <div className="hidden lg:block mt-6 border border-border/40 bg-card/30 p-3">
            <p className="text-xs font-bold text-muted-foreground mb-2 flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5" />المصادر المدعومة
            </p>
            <div className="flex flex-wrap gap-1">
              {["MangaDex","MangaFire","MangaFox","MangaNelo","MangaPark","MangaReader","Webtoon","Asura","TcbScans","SenManga","KomikCast","+ 10 أخرى"].map(s => (
                <span key={s} className="text-xs bg-muted px-1.5 py-0.5 text-muted-foreground">{s}</span>
              ))}
            </div>
          </div>
        </aside>

        {/* ── CONTENT ── */}
        <div className="flex-1 min-w-0">

          {/* STEP 1 ─────────────────────────────────────────────────── */}
          {step === 1 && (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-400">
              <div>
                <h2 className="text-3xl font-black mb-1">البحث عن مانغا</h2>
                <p className="text-muted-foreground">ابحث بالاسم أو الصق رابط الفصل مباشرة. يدعم المانغا والمانهوا والمانها.</p>
              </div>

              <Tabs defaultValue="search">
                <TabsList className="w-full max-w-sm grid grid-cols-2 bg-card border border-border/50 h-11 p-0.5">
                  <TabsTrigger value="search" className="data-[state=active]:bg-primary data-[state=active]:text-white">بحث بالاسم</TabsTrigger>
                  <TabsTrigger value="url"    className="data-[state=active]:bg-primary data-[state=active]:text-white">رابط مباشر</TabsTrigger>
                </TabsList>

                <TabsContent value="search" className="mt-5 space-y-5">
                  <div className="flex gap-2">
                    <Input
                      placeholder="مثال: One Piece / Solo Leveling / Naruto"
                      value={title} onChange={(e) => setTitle(e.target.value)}
                      className="h-12 bg-card border-border/50 text-base"
                      onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                    />
                    <Button className="h-12 px-7 font-bold" onClick={handleSearch} disabled={searchM.isPending || !title}>
                      {searchM.isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : <Search className="w-5 h-5" />}
                    </Button>
                  </div>

                  {searchM.isError && (
                    <p className="text-red-400 text-sm flex items-center gap-2 bg-red-500/10 border border-red-500/20 p-3">
                      <AlertCircle className="w-4 h-4 shrink-0" />فشل البحث — تأكد من تشغيل السيرفر.
                    </p>
                  )}

                  {results.length > 0 && !selectedManga && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {results.map((r, i) => (
                        <button key={i} onClick={() => handleSelectManga(r.url || "")}
                          className="flex items-center gap-3 p-3 bg-card border border-border/50 hover:border-primary/50 hover:bg-primary/5 transition-colors text-right">
                          {r.cover && <img src={r.cover} alt="" className="w-10 h-14 object-cover shrink-0 bg-muted" />}
                          <div className="flex-1 min-w-0">
                            <p className="font-bold text-sm leading-snug truncate">{r.title}</p>
                            <div className="flex gap-1.5 mt-1">
                              <span className="text-xs bg-primary/20 text-primary px-1.5 py-0.5">{r.type || "مانغا"}</span>
                              <span className="text-xs text-muted-foreground">{r.source}</span>
                            </div>
                          </div>
                          <ChevronLeft className="w-4 h-4 opacity-40 shrink-0" />
                        </button>
                      ))}
                    </div>
                  )}

                  {chaptersM.isPending && (
                    <div className="flex items-center gap-3 text-muted-foreground text-sm py-3">
                      <Loader2 className="w-4 h-4 animate-spin" />جاري جلب قائمة الفصول...
                    </div>
                  )}

                  {chapters.length > 0 && (
                    <div className="space-y-3 animate-in fade-in">
                      <div className="flex items-center justify-between">
                        <h3 className="text-lg font-bold">{chapters.length} فصل متاح</h3>
                        <Button variant="ghost" size="sm" onClick={() => { setChapters([]); setSelectedManga(null); }}>
                          عودة
                        </Button>
                      </div>
                      <ScrollArea className="h-[380px] border border-border/50 bg-card p-3">
                        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
                          {chapters.map((ch, i) => (
                            <button key={i} onClick={() => goToDownload(ch.url || "")}
                              className="p-2.5 bg-background border border-border/50 hover:border-primary hover:bg-primary/5 transition-colors text-center flex flex-col items-center gap-0.5">
                              <span className="text-xs text-muted-foreground">فصل</span>
                              <span className="text-base font-black">{ch.chapter_num}</span>
                              {ch.pages ? <span className="text-xs text-muted-foreground/60">{ch.pages}ص</span> : null}
                            </button>
                          ))}
                        </div>
                      </ScrollArea>
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="url" className="mt-5">
                  <Card className="border-border/50 bg-card">
                    <CardHeader>
                      <CardTitle>رابط الفصل المباشر</CardTitle>
                      <CardDescription>الصق رابط أي فصل من المواقع المدعومة</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <Input dir="ltr" placeholder="https://mangadex.org/chapter/..."
                        value={directUrl} onChange={(e) => setDirectUrl(e.target.value)}
                        className="h-12 font-mono" onKeyDown={(e) => e.key === "Enter" && directUrl && goToDownload(directUrl)} />
                    </CardContent>
                    <CardFooter>
                      <Button className="w-full h-12 font-bold text-base" onClick={() => goToDownload(directUrl)} disabled={!directUrl}>
                        متابعة للتحميل
                      </Button>
                    </CardFooter>
                  </Card>
                </TabsContent>
              </Tabs>
            </div>
          )}

          {/* STEP 2 ─────────────────────────────────────────────────── */}
          {step === 2 && (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-400">
              <div className="flex justify-between items-end">
                <div>
                  <h2 className="text-3xl font-black mb-1">تحميل الصور</h2>
                  <p className="text-xs text-muted-foreground font-mono break-all">{chapterUrl}</p>
                </div>
                <Button variant="outline" size="sm" onClick={() => setStep(1)}>تغيير الفصل</Button>
              </div>

              {!images.length ? (
                <Card className="border-border/50 bg-card/50">
                  <CardContent className="flex flex-col items-center justify-center py-20 text-center space-y-6">
                    <div className="w-20 h-20 bg-primary/10 flex items-center justify-center">
                      <Download className="w-10 h-10 text-primary" />
                    </div>
                    <div>
                      <h3 className="text-2xl font-bold mb-2">جاهز للتحميل</h3>
                      <p className="text-muted-foreground max-w-md">سيتم سحب جميع صور الفصل تلقائياً (MangaDex API / gallery-dl).</p>
                    </div>
                    {downloadM.isPending && (
                      <div className="w-full max-w-md space-y-2">
                        <Progress value={40} className="h-2" />
                        <p className="text-sm text-muted-foreground animate-pulse">جاري التحميل...</p>
                      </div>
                    )}
                    {downloadM.isError && (
                      <p className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 p-3 max-w-md">
                        فشل التحميل — تأكد من صحة الرابط.
                      </p>
                    )}
                    <Button size="lg" className="px-12 h-14 font-bold text-base" onClick={handleDownload} disabled={downloadM.isPending}>
                      {downloadM.isPending ? <><Loader2 className="w-5 h-5 ml-2 animate-spin" />يُحمَّل...</> : "بدء التحميل"}
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-bold flex items-center gap-2">
                      <CheckCircle2 className="text-green-500 w-5 h-5" />
                      تم تحميل {images.length} صورة
                    </h3>
                    <Button onClick={() => setStep(3)} className="font-bold">المتابعة للتحليل</Button>
                  </div>
                  <div className="grid grid-cols-3 md:grid-cols-5 lg:grid-cols-6 gap-2">
                    {images.map((img, i) => (
                      <div key={i} className="aspect-[2/3] relative overflow-hidden border border-border/50 bg-muted">
                        <img src={`data:image/jpeg;base64,${img}`} alt={`Page ${i+1}`}
                          className="w-full h-full object-cover opacity-80 hover:opacity-100 transition-opacity" loading="lazy" />
                        <div className="absolute top-1 right-1 bg-black/80 px-1.5 py-0.5 text-xs font-mono font-bold">{i+1}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 3 ─────────────────────────────────────────────────── */}
          {step === 3 && (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-400">
              <div>
                <h2 className="text-3xl font-black mb-1">التحليل بالذكاء الاصطناعي</h2>
                <p className="text-muted-foreground">Gemini يقرأ الصور ويُلخّص أحداث الفصل بالعربية.</p>
              </div>
              {!hasCreds && (
                <div className="flex items-center gap-3 bg-yellow-500/10 border border-yellow-500/30 p-4">
                  <AlertCircle className="w-5 h-5 text-yellow-500 shrink-0" />
                  <div>
                    <p className="font-bold text-yellow-400">كوكيز Gemini مطلوبة</p>
                    <button className="text-xs underline text-yellow-400/80" onClick={() => setSettingsOpen(true)}>أضفها الآن</button>
                  </div>
                </div>
              )}
              {!analysis ? (
                <Card className="border-border/50 bg-card">
                  <CardContent className="flex flex-col items-center justify-center py-20 text-center space-y-6">
                    <div className="w-20 h-20 bg-primary/10 flex items-center justify-center relative">
                      <BrainCircuit className="w-10 h-10 text-primary" />
                      {analyzeM.isPending && <div className="absolute inset-0 border-t-2 border-primary animate-spin" />}
                    </div>
                    <div>
                      <h3 className="text-2xl font-bold mb-2">قراءة المانجا</h3>
                      <p className="text-muted-foreground max-w-md">~5 دقائق — يتم إرسال {images.length} صورة إلى Gemini.</p>
                    </div>
                    {analyzeM.isPending && (
                      <div className="w-full max-w-md space-y-2">
                        <Progress value={45} className="h-2" />
                        <p className="text-sm text-muted-foreground animate-pulse">جاري التحليل...</p>
                      </div>
                    )}
                    {analyzeM.isError && (
                      <p className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 p-3 max-w-md">
                        فشل التحليل — تأكد من صحة الكوكيز.
                      </p>
                    )}
                    <Button size="lg" className="px-12 h-14 font-bold text-base" onClick={handleAnalyze} disabled={analyzeM.isPending || !hasCreds}>
                      {analyzeM.isPending ? "قيد المعالجة..." : "بدء التحليل"}
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <div className="animate-in fade-in space-y-4">
                  <Card className="border-border/50 bg-card relative overflow-hidden">
                    <div className="absolute top-0 left-0 w-1 h-full bg-primary" />
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2"><CheckCircle2 className="text-green-500 w-5 h-5" />اكتمل التحليل</CardTitle>
                      <CardDescription>{analysis.pageCount} صفحة — ملخص أحداث الفصل</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <p className="text-base leading-relaxed whitespace-pre-wrap">{analysis.summary}</p>
                    </CardContent>
                    <CardFooter className="border-t border-border/50 bg-muted/20 mt-4">
                      <Button onClick={() => setStep(4)} className="w-full font-bold text-base h-12">المتابعة لكتابة السيناريو</Button>
                    </CardFooter>
                  </Card>
                </div>
              )}
            </div>
          )}

          {/* STEP 4 ─────────────────────────────────────────────────── */}
          {step === 4 && (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-400">
              <div>
                <h2 className="text-3xl font-black mb-1">السيناريو الصوتي</h2>
                <p className="text-muted-foreground">توليد نص درامي عربي لكل صفحة.</p>
              </div>
              {!hasCreds && (
                <div className="flex items-center gap-3 bg-yellow-500/10 border border-yellow-500/30 p-4">
                  <AlertCircle className="w-5 h-5 text-yellow-500 shrink-0" />
                  <div>
                    <p className="font-bold text-yellow-400">كوكيز Gemini مطلوبة</p>
                    <button className="text-xs underline text-yellow-400/80" onClick={() => setSettingsOpen(true)}>أضفها الآن</button>
                  </div>
                </div>
              )}
              {!script ? (
                <Card className="border-border/50 bg-card">
                  <CardContent className="flex flex-col items-center justify-center py-20 text-center space-y-6">
                    <div className="w-20 h-20 bg-primary/10 flex items-center justify-center">
                      <Mic className="w-10 h-10 text-primary" />
                    </div>
                    <div>
                      <h3 className="text-2xl font-bold mb-2">توليد السيناريو</h3>
                      <p className="text-muted-foreground max-w-md">~15 دقيقة — نص عربي احترافي لكل صفحة.</p>
                    </div>
                    {scriptM.isPending && (
                      <div className="w-full max-w-md space-y-2">
                        <Progress value={60} className="h-2" />
                        <p className="text-sm text-muted-foreground animate-pulse">جاري الكتابة...</p>
                      </div>
                    )}
                    {scriptM.isError && (
                      <p className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 p-3 max-w-md">
                        فشل توليد السيناريو — تأكد من الكوكيز.
                      </p>
                    )}
                    <Button size="lg" className="px-12 h-14 font-bold text-base" onClick={handleScript} disabled={scriptM.isPending || !hasCreds}>
                      {scriptM.isPending ? "قيد المعالجة..." : "توليد السيناريو"}
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-4">
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="text-xl font-black">{script.title || "سيناريو الفصل"}</h3>
                      <p className="text-sm text-muted-foreground">يمكنك تعديل النص ومدة كل صفحة</p>
                    </div>
                    <Button onClick={() => setStep(5)} className="font-bold shrink-0">المتابعة للإنتاج</Button>
                  </div>
                  <div className="space-y-3">
                    {scriptItems.map((item, i) => (
                      <div key={i} className="flex gap-3 p-4 bg-card border border-border/50 hover:border-primary/30 transition-colors">
                        <div className="shrink-0 w-14">
                          <div className="aspect-[2/3] border border-border/50 bg-muted relative">
                            {images[item.page ? item.page - 1 : i] && (
                              <img src={`data:image/jpeg;base64,${images[item.page ? item.page - 1 : i]}`} className="w-full h-full object-cover" />
                            )}
                            <div className="absolute bottom-0 inset-x-0 bg-black/70 text-center text-xs font-mono py-0.5">{item.page}</div>
                          </div>
                        </div>
                        <div className="flex-1 space-y-2">
                          <Textarea value={item.narration || ""} onChange={(e) => updateItem(i, "narration", e.target.value)}
                            className="min-h-[72px] resize-y bg-background text-sm leading-relaxed" dir="rtl" />
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <span className="font-bold">مدة العرض (ثواني):</span>
                            <Input type="number" value={item.duration || 5} onChange={(e) => updateItem(i, "duration", parseFloat(e.target.value))}
                              className="w-16 bg-background h-7 text-sm" min={1} />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 5 ─────────────────────────────────────────────────── */}
          {step === 5 && (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-400">
              <div>
                <h2 className="text-3xl font-black mb-1">إنتاج الفيديو النهائي</h2>
                <p className="text-muted-foreground">دمج الصور والسيناريو والتعليق الصوتي العربي.</p>
              </div>
              <Card className="border-border/50 bg-card overflow-hidden">
                <CardContent className="p-0">
                  {videoPath ? (
                    <div className="flex flex-col items-center py-24 text-center space-y-6 bg-gradient-to-b from-primary/10 to-background">
                      <div className="w-24 h-24 bg-primary/20 flex items-center justify-center">
                        <CheckCircle2 className="w-12 h-12 text-primary" />
                      </div>
                      <div>
                        <h3 className="text-3xl font-black mb-2">الفيديو جاهز</h3>
                        <p className="text-muted-foreground">تم إنتاج الفيديو بنجاح.</p>
                      </div>
                      <div className="bg-background/80 p-3 border border-border/50 font-mono text-xs max-w-lg w-full break-all" dir="ltr">
                        {videoPath}
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center py-20 text-center space-y-6">
                      <div className="w-20 h-20 bg-primary/10 flex items-center justify-center">
                        <Film className="w-10 h-10 text-primary" />
                      </div>
                      <div>
                        <h3 className="text-2xl font-bold mb-2">رندر الفيديو</h3>
                        <p className="text-muted-foreground max-w-md">
                          دمج الصوت العربي مع الصور (~20 دقيقة).<br />
                          <span className="text-sm text-muted-foreground/60">{scriptItems.length} صفحة · {images.length} صورة</span>
                        </p>
                      </div>
                      {videoM.isPending && (
                        <div className="w-full max-w-md space-y-2">
                          <Progress value={85} className="h-2" />
                          <p className="text-sm text-muted-foreground animate-pulse">جاري الرندر...</p>
                        </div>
                      )}
                      {videoM.isError && (
                        <p className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 p-3 max-w-md">فشل إنتاج الفيديو.</p>
                      )}
                      <Button size="lg" className="px-12 h-14 font-bold text-base" onClick={handleVideo} disabled={videoM.isPending || !scriptItems.length}>
                        {videoM.isPending ? <><Loader2 className="w-5 h-5 ml-2 animate-spin" />قيد الإنتاج...</> : "بدء الرندر"}
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
