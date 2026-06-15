import { useState } from "react";
import { 
  useSearchManga, 
  useGetMangaChapters, 
  useDownloadMangaChapter, 
  useAnalyzeManga, 
  useGenerateMangaScript, 
  useGenerateMangaVideo 
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Loader2, Search, Download, BrainCircuit, Mic, Film, Play, Image as ImageIcon, CheckCircle2, ChevronLeft } from "lucide-react";
import type { MangaResult, MangaChapter, MangaAnalysis, ScriptItem, MangaScript } from "@workspace/api-client-react/src/generated/api.schemas";

export default function Home() {
  // Step state
  const [currentStep, setCurrentStep] = useState<number>(1);
  
  // Data state
  const [mangaTitle, setMangaTitle] = useState("");
  const [directUrl, setDirectUrl] = useState("");
  const [searchResults, setSearchResults] = useState<MangaResult[]>([]);
  const [selectedManga, setSelectedManga] = useState<string | null>(null);
  const [chapters, setChapters] = useState<MangaChapter[]>([]);
  const [selectedChapter, setSelectedChapter] = useState<string | null>(null);
  
  const [images, setImages] = useState<string[]>([]);
  const [analysis, setAnalysis] = useState<MangaAnalysis | null>(null);
  const [script, setScript] = useState<MangaScript | null>(null);
  const [videoPath, setVideoPath] = useState<string | null>(null);

  // Editable script
  const [editableScriptItems, setEditableScriptItems] = useState<ScriptItem[]>([]);

  // Mutations
  const searchManga = useSearchManga();
  const getChapters = useGetMangaChapters();
  const downloadChapter = useDownloadMangaChapter();
  const analyzeManga = useAnalyzeManga();
  const generateScript = useGenerateMangaScript();
  const generateVideo = useGenerateMangaVideo();

  // Step 1: Search or Input URL
  const handleSearch = () => {
    if (!mangaTitle) return;
    searchManga.mutate({ data: { title: mangaTitle } }, {
      onSuccess: (data) => setSearchResults(data)
    });
  };

  const handleSelectManga = (url: string) => {
    setSelectedManga(url);
    getChapters.mutate({ data: { url } }, {
      onSuccess: (data) => setChapters(data)
    });
  };

  const handleSelectChapter = (url: string) => {
    setSelectedChapter(url);
    setCurrentStep(2);
  };

  const handleDirectUrl = () => {
    if (!directUrl) return;
    setSelectedChapter(directUrl);
    setCurrentStep(2);
  };

  // Step 2: Download
  const handleDownload = () => {
    if (!selectedChapter) return;
    downloadChapter.mutate({ data: { url: selectedChapter } }, {
      onSuccess: (data) => {
        setImages(data);
        setCurrentStep(3);
      }
    });
  };

  // Step 3: Analyze
  const handleAnalyze = () => {
    if (!images.length) return;
    analyzeManga.mutate({ data: { images, language: "Arabic" } }, {
      onSuccess: (data) => {
        setAnalysis(data);
        setCurrentStep(4);
      }
    });
  };

  // Step 4: Generate Script
  const handleGenerateScript = () => {
    if (!images.length) return;
    generateScript.mutate({ data: { images, language: "Arabic" } }, {
      onSuccess: (data) => {
        setScript(data);
        setEditableScriptItems(data.script || []);
        setCurrentStep(5);
      }
    });
  };

  const updateScriptItem = (index: number, field: keyof ScriptItem, value: any) => {
    const newItems = [...editableScriptItems];
    newItems[index] = { ...newItems[index], [field]: value };
    setEditableScriptItems(newItems);
  };

  // Step 5: Generate Video
  const handleGenerateVideo = () => {
    if (!editableScriptItems.length || !images.length) return;
    generateVideo.mutate({ data: { script: editableScriptItems, images, language: "Arabic" } }, {
      onSuccess: (data) => {
        if (data.video_path) {
          setVideoPath(data.video_path);
        }
      }
    });
  };

  const steps = [
    { num: 1, title: "اختيار الفصل", icon: Search },
    { num: 2, title: "تحميل الصور", icon: Download },
    { num: 3, title: "تحليل الذكاء الاصطناعي", icon: BrainCircuit },
    { num: 4, title: "كتابة السيناريو", icon: Mic },
    { num: 5, title: "إنتاج الفيديو", icon: Film },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground font-sans" dir="rtl">
      <header className="border-b border-border/50 bg-card/50 backdrop-blur-md sticky top-0 z-50">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-primary flex items-center justify-center">
              <Play className="w-5 h-5 text-white fill-current" />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-white">Manga<span className="text-primary">2</span>Video</h1>
          </div>
          <Badge variant="outline" className="font-mono text-xs text-muted-foreground">V 1.0.0</Badge>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8 max-w-6xl flex gap-8 flex-col lg:flex-row">
        {/* Sidebar Stepper */}
        <aside className="w-full lg:w-64 shrink-0">
          <nav className="flex flex-row lg:flex-col gap-2 overflow-x-auto pb-4 lg:pb-0 hide-scrollbar">
            {steps.map((step) => {
              const isActive = currentStep === step.num;
              const isPast = currentStep > step.num;
              const Icon = step.icon;
              return (
                <button
                  key={step.num}
                  className={`flex items-center gap-4 p-4 text-start transition-all duration-300 min-w-[200px] lg:min-w-0 ${
                    isActive 
                      ? "bg-primary/10 border-r-4 border-primary text-primary" 
                      : isPast 
                        ? "text-muted-foreground hover:bg-card/50 border-r-4 border-transparent" 
                        : "text-muted-foreground/50 border-r-4 border-transparent opacity-50 cursor-not-allowed"
                  }`}
                  onClick={() => isPast && setCurrentStep(step.num)}
                  disabled={!isPast && !isActive}
                >
                  <div className={`w-8 h-8 flex items-center justify-center shrink-0 ${
                    isActive ? "bg-primary text-white" : isPast ? "bg-primary/20 text-primary" : "bg-muted text-muted-foreground"
                  }`}>
                    {isPast ? <CheckCircle2 className="w-4 h-4" /> : <Icon className="w-4 h-4" />}
                  </div>
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider opacity-70">الخطوة {step.num}</div>
                    <div className="font-bold">{step.title}</div>
                  </div>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Content Area */}
        <div className="flex-1 min-w-0">
          {/* STEP 1: Search & Select */}
          {currentStep === 1 && (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div>
                <h2 className="text-3xl font-black mb-2">البحث عن مانجا</h2>
                <p className="text-muted-foreground">ابحث عن المانجا المفضلة لديك أو أدخل رابط الفصل مباشرة للبدء في تحويله إلى فيديو.</p>
              </div>

              <Tabs defaultValue="search" className="w-full">
                <TabsList className="w-full max-w-md grid grid-cols-2 bg-card border border-border/50 h-12 p-1">
                  <TabsTrigger value="search" className="data-[state=active]:bg-primary data-[state=active]:text-white">بحث بالاسم</TabsTrigger>
                  <TabsTrigger value="url" className="data-[state=active]:bg-primary data-[state=active]:text-white">رابط مباشر</TabsTrigger>
                </TabsList>
                
                <TabsContent value="search" className="mt-6 space-y-6">
                  <div className="flex gap-2">
                    <Input 
                      placeholder="أدخل اسم المانجا (مثال: One Piece)" 
                      value={mangaTitle} 
                      onChange={(e) => setMangaTitle(e.target.value)}
                      className="h-12 bg-card border-border/50 focus-visible:ring-primary text-lg"
                      onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                    />
                    <Button 
                      className="h-12 px-8 font-bold" 
                      onClick={handleSearch}
                      disabled={searchManga.isPending || !mangaTitle}
                    >
                      {searchManga.isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : "بحث"}
                    </Button>
                  </div>

                  {searchResults.length > 0 && !selectedManga && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {searchResults.map((result, idx) => (
                        <button
                          key={idx}
                          onClick={() => handleSelectManga(result.url || "")}
                          className="flex items-center p-4 bg-card border border-border/50 hover:border-primary/50 hover:bg-card/80 transition-colors text-right"
                        >
                          <span className="font-bold text-lg">{result.title}</span>
                          <ChevronLeft className="w-5 h-5 mr-auto opacity-50" />
                        </button>
                      ))}
                    </div>
                  )}

                  {chapters.length > 0 && (
                    <div className="space-y-4 animate-in fade-in">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xl font-bold">الفصول المتاحة</h3>
                        <Button variant="ghost" size="sm" onClick={() => { setChapters([]); setSelectedManga(null); }}>
                          عودة للنتائج
                        </Button>
                      </div>
                      <ScrollArea className="h-[400px] border border-border/50 bg-card p-4">
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                          {chapters.map((ch, idx) => (
                            <button
                              key={idx}
                              onClick={() => handleSelectChapter(ch.url || "")}
                              className="p-3 bg-background border border-border/50 hover:border-primary hover:bg-primary/5 transition-colors font-mono text-center flex flex-col items-center gap-1"
                            >
                              <span className="text-xs text-muted-foreground uppercase">الفصل</span>
                              <span className="text-xl font-bold">{ch.chapter_num}</span>
                            </button>
                          ))}
                        </div>
                      </ScrollArea>
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="url" className="mt-6 space-y-4">
                  <Card className="border-border/50 bg-card">
                    <CardHeader>
                      <CardTitle>رابط الفصل</CardTitle>
                      <CardDescription>الصق الرابط المباشر للفصل من الموقع المدعوم</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <Input 
                        placeholder="https://..." 
                        value={directUrl} 
                        onChange={(e) => setDirectUrl(e.target.value)}
                        className="h-12 text-left"
                        dir="ltr"
                      />
                    </CardContent>
                    <CardFooter>
                      <Button 
                        className="w-full h-12 font-bold text-lg" 
                        onClick={handleDirectUrl}
                        disabled={!directUrl}
                      >
                        متابعة
                      </Button>
                    </CardFooter>
                  </Card>
                </TabsContent>
              </Tabs>
            </div>
          )}

          {/* STEP 2: Download */}
          {currentStep === 2 && (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="flex justify-between items-end">
                <div>
                  <h2 className="text-3xl font-black mb-2">تحميل الصور</h2>
                  <p className="text-muted-foreground break-all">{selectedChapter}</p>
                </div>
                <Button variant="outline" onClick={() => setCurrentStep(1)}>تغيير الفصل</Button>
              </div>

              {!images.length ? (
                <Card className="border-border/50 bg-card/50">
                  <CardContent className="flex flex-col items-center justify-center py-20 text-center space-y-6">
                    <div className="w-20 h-20 bg-primary/10 flex items-center justify-center">
                      <Download className="w-10 h-10 text-primary" />
                    </div>
                    <div>
                      <h3 className="text-2xl font-bold mb-2">جاهز للتحميل</h3>
                      <p className="text-muted-foreground max-w-md mx-auto">سيتم سحب جميع صور الفصل وتجهيزها للمعالجة.</p>
                    </div>
                    <Button 
                      size="lg" 
                      className="px-12 h-14 text-lg font-bold" 
                      onClick={handleDownload}
                      disabled={downloadChapter.isPending}
                    >
                      {downloadChapter.isPending ? (
                        <>
                          <Loader2 className="w-5 h-5 ml-2 animate-spin" />
                          جاري التحميل...
                        </>
                      ) : "بدء التحميل"}
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xl font-bold flex items-center gap-2">
                      <CheckCircle2 className="text-primary w-5 h-5" />
                      تم تحميل {images.length} صورة بنجاح
                    </h3>
                    <Button onClick={() => setCurrentStep(3)} className="font-bold">المتابعة للتحليل</Button>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                    {images.map((img, idx) => (
                      <div key={idx} className="aspect-[2/3] relative group overflow-hidden border border-border/50 bg-muted">
                        <img 
                          src={`data:image/jpeg;base64,${img}`} 
                          alt={`Page ${idx + 1}`} 
                          className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity"
                          loading="lazy"
                        />
                        <div className="absolute top-2 right-2 bg-black/80 px-2 py-1 text-xs font-mono font-bold">
                          {idx + 1}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 3: Analyze */}
          {currentStep === 3 && (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div>
                <h2 className="text-3xl font-black mb-2">التحليل بالذكاء الاصطناعي</h2>
                <p className="text-muted-foreground">يقوم Gemini بقراءة أحداث الفصل وفهم القصة وتحديد المشاعر.</p>
              </div>

              {!analysis ? (
                <Card className="border-border/50 bg-card">
                  <CardContent className="flex flex-col items-center justify-center py-20 text-center space-y-6">
                    <div className="w-20 h-20 bg-primary/10 flex items-center justify-center relative">
                      <BrainCircuit className="w-10 h-10 text-primary" />
                      {analyzeManga.isPending && (
                        <div className="absolute inset-0 border-t-2 border-primary animate-spin"></div>
                      )}
                    </div>
                    <div>
                      <h3 className="text-2xl font-bold mb-2">قراءة المانجا</h3>
                      <p className="text-muted-foreground max-w-md mx-auto">
                        تستغرق هذه العملية حوالي 5 دقائق، حيث يتم إرسال الصور لنموذج Gemini الرؤيوي.
                      </p>
                    </div>
                    {analyzeManga.isPending && (
                      <div className="w-full max-w-md space-y-2">
                        <Progress value={45} className="h-2" />
                        <p className="text-sm text-muted-foreground animate-pulse">جاري التحليل... يرجى الانتظار</p>
                      </div>
                    )}
                    <Button 
                      size="lg" 
                      className="px-12 h-14 text-lg font-bold mt-4" 
                      onClick={handleAnalyze}
                      disabled={analyzeManga.isPending}
                    >
                      {analyzeManga.isPending ? "قيد المعالجة..." : "بدء التحليل"}
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-6 animate-in fade-in">
                  <Card className="border-border/50 bg-card relative overflow-hidden">
                    <div className="absolute top-0 left-0 w-1 h-full bg-primary"></div>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <CheckCircle2 className="text-primary w-6 h-6" />
                        اكتمل التحليل
                      </CardTitle>
                      <CardDescription>ملخص الأحداث التي تم استيعابها من الصور ({analysis.pageCount} صفحة)</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <p className="text-lg leading-relaxed whitespace-pre-wrap font-medium">{analysis.summary}</p>
                    </CardContent>
                    <CardFooter className="bg-muted/30 pt-4 mt-4 border-t border-border/50">
                      <Button onClick={() => setCurrentStep(4)} className="w-full font-bold text-lg h-12">
                        المتابعة لكتابة السيناريو
                      </Button>
                    </CardFooter>
                  </Card>
                </div>
              )}
            </div>
          )}

          {/* STEP 4: Script */}
          {currentStep === 4 && (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="flex justify-between items-end">
                <div>
                  <h2 className="text-3xl font-black mb-2">كتابة السيناريو الصوتي</h2>
                  <p className="text-muted-foreground">صياغة النص المروي لكل صفحة ليناسب التعليق الصوتي الدرامي.</p>
                </div>
              </div>

              {!script ? (
                <Card className="border-border/50 bg-card">
                  <CardContent className="flex flex-col items-center justify-center py-20 text-center space-y-6">
                    <div className="w-20 h-20 bg-primary/10 flex items-center justify-center relative">
                      <Mic className="w-10 h-10 text-primary" />
                    </div>
                    <div>
                      <h3 className="text-2xl font-bold mb-2">توليد السيناريو</h3>
                      <p className="text-muted-foreground max-w-md mx-auto">
                        تستغرق هذه العملية حوالي 15 دقيقة لبناء نص عربي احترافي لجميع الصفحات.
                      </p>
                    </div>
                    {generateScript.isPending && (
                      <div className="w-full max-w-md space-y-2">
                        <Progress value={60} className="h-2" />
                        <p className="text-sm text-muted-foreground animate-pulse">جاري الكتابة... يرجى الانتظار</p>
                      </div>
                    )}
                    <Button 
                      size="lg" 
                      className="px-12 h-14 text-lg font-bold mt-4" 
                      onClick={handleGenerateScript}
                      disabled={generateScript.isPending}
                    >
                      {generateScript.isPending ? "قيد المعالجة..." : "توليد السيناريو"}
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-6">
                  <Card className="border-border/50 bg-card/50">
                    <CardHeader className="pb-4 border-b border-border/50 mb-4">
                      <div className="flex justify-between items-center">
                        <div>
                          <CardTitle className="text-2xl">{script.title || "سيناريو الفصل"}</CardTitle>
                          <CardDescription>يمكنك تعديل النص وتحديد مدة العرض لكل صفحة</CardDescription>
                        </div>
                        <Button onClick={() => setCurrentStep(5)} className="font-bold">المتابعة للإنتاج</Button>
                      </div>
                    </CardHeader>
                    <CardContent className="p-0">
                      <div className="flex flex-col">
                        {editableScriptItems.map((item, idx) => (
                          <div key={idx} className="flex gap-4 p-4 border-b border-border/50 hover:bg-muted/20 transition-colors">
                            <div className="shrink-0 w-24">
                              <div className="aspect-[2/3] border border-border/50 bg-muted relative mb-2">
                                {images[item.page ? item.page - 1 : idx] && (
                                  <img 
                                    src={`data:image/jpeg;base64,${images[item.page ? item.page - 1 : idx]}`} 
                                    className="w-full h-full object-cover"
                                  />
                                )}
                                <Badge className="absolute top-1 right-1 px-1 min-w-[20px] justify-center bg-black/80">
                                  {item.page}
                                </Badge>
                              </div>
                            </div>
                            <div className="flex-1 space-y-4">
                              <div>
                                <label className="text-xs font-bold text-muted-foreground mb-1 block">النص المروي</label>
                                <Textarea 
                                  value={item.narration || ""} 
                                  onChange={(e) => updateScriptItem(idx, "narration", e.target.value)}
                                  className="min-h-[100px] resize-y bg-background font-medium text-base leading-relaxed"
                                  dir="rtl"
                                />
                              </div>
                              <div className="flex items-center gap-4">
                                <label className="text-xs font-bold text-muted-foreground">مدة العرض (ثواني):</label>
                                <Input 
                                  type="number" 
                                  value={item.duration || 5} 
                                  onChange={(e) => updateScriptItem(idx, "duration", parseFloat(e.target.value))}
                                  className="w-24 bg-background"
                                />
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </div>
              )}
            </div>
          )}

          {/* STEP 5: Video */}
          {currentStep === 5 && (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div>
                <h2 className="text-3xl font-black mb-2">إنتاج الفيديو النهائي</h2>
                <p className="text-muted-foreground">تجميع الصور والسيناريو والتعليق الصوتي لإنتاج الفيديو الختامي.</p>
              </div>

              <Card className="border-border/50 bg-card overflow-hidden">
                <CardContent className="p-0">
                  {videoPath ? (
                    <div className="flex flex-col items-center justify-center py-24 text-center space-y-6 bg-gradient-to-b from-primary/10 to-background">
                      <div className="w-24 h-24 bg-primary/20 flex items-center justify-center relative rounded-full">
                        <CheckCircle2 className="w-12 h-12 text-primary" />
                        <div className="absolute inset-0 border-2 border-primary rounded-full animate-ping opacity-20"></div>
                      </div>
                      <div>
                        <h3 className="text-3xl font-black mb-2">الفيديو جاهز!</h3>
                        <p className="text-muted-foreground max-w-md mx-auto">تم إنتاج الفيديو بنجاح وهو جاهز للتحميل والمشاركة.</p>
                      </div>
                      <div className="bg-background/80 p-4 border border-border/50 font-mono text-sm max-w-lg w-full break-all text-left" dir="ltr">
                        {videoPath}
                      </div>
                      <Button asChild size="lg" className="px-12 h-14 text-lg font-bold">
                        <a href={`/api/manga/video-batch`} download>
                          <Download className="w-5 h-5 ml-2" />
                          تحميل الفيديو (MP4)
                        </a>
                      </Button>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center py-20 text-center space-y-6">
                      <div className="w-20 h-20 bg-primary/10 flex items-center justify-center relative">
                        <Film className="w-10 h-10 text-primary" />
                      </div>
                      <div>
                        <h3 className="text-2xl font-bold mb-2">رندر الفيديو</h3>
                        <p className="text-muted-foreground max-w-md mx-auto">
                          هذه العملية تتطلب دمج الصوت والصور وتستغرق حوالي 20 دقيقة.
                        </p>
                      </div>
                      {generateVideo.isPending && (
                        <div className="w-full max-w-md space-y-2">
                          <Progress value={85} className="h-2" />
                          <p className="text-sm text-muted-foreground animate-pulse">جاري الرندر... يرجى الانتظار</p>
                        </div>
                      )}
                      <Button 
                        size="lg" 
                        className="px-12 h-14 text-lg font-bold mt-4" 
                        onClick={handleGenerateVideo}
                        disabled={generateVideo.isPending}
                      >
                        {generateVideo.isPending ? "قيد الإنتاج..." : "بدء الرندر"}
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
