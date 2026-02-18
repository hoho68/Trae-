import { useState, useEffect, useRef } from 'react'
import { Plus, ChevronRight, Play, Star, Save, RefreshCw, ArrowLeft, Copy, Check, Link, Video, Image as ImageIcon, Upload, Film } from 'lucide-react'
import { cn } from '@/lib/utils'
import { apiClient } from '@/lib/api'
import { VideoProcessor } from '@/lib/video-processor'
import { ErrorBoundary } from '@/components/error-boundary'
import { PrismConfig } from '@/components/prism-config'
import { AnalysisEditor } from '@/components/analysis-editor'
import { MediaWorkbench } from '@/components/media-workbench'
import { CharacterAssets } from '@/components/character-assets'
import { Toaster } from '@/components/ui/toaster'
import { useToast } from '@/components/ui/use-toast'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'

import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

// --- Main App Wrapper ---
const App = () => {
  return (
    <ErrorBoundary>
      <AppContent />
      <Toaster />
    </ErrorBoundary>
  )
}

// --- App Logic ---
function AppContent() {
  const [view, setView] = useState('list'); // 'list', 'project'
  const [projects, setProjects] = useState([]);
  const [currentProject, setCurrentProject] = useState(null);
  const [loading, setLoading] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const { toast } = useToast();

  // Project Detail State
  const [sceneDesc, setSceneDesc] = useState('');
  // New config state for Prism
  const [prismConfig, setPrismConfig] = useState({
    camera: "static shot",
    lighting: "natural",
    physics: false,
    speed: "normal",
    atmosphere: []
  });
  const [useAI, setUseAI] = useState(false);
  const [selectedModel, setSelectedModel] = useState("doubao-pro"); // Default to Doubao
  
  // Video Analysis State
  const [videoUrl, setVideoUrl] = useState('');
  const [analyzingVideo, setAnalyzingVideo] = useState(false);
  const [videoAnalysisResult, setVideoAnalysisResult] = useState(null);
  const videoInputRef = useRef(null);
  const [videoFile, setVideoFile] = useState(null);
  const [videoProcessingProgress, setVideoProcessingProgress] = useState(0);
  
  // Video Generation State
  const [isGeneratingVideo, setIsGeneratingVideo] = useState(false);
  const [previewVideoUrl, setPreviewVideoUrl] = useState(null);

  // Image Analysis State
  const fileInputRef = useRef(null);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [analyzingImage, setAnalyzingImage] = useState(false);
  const [imageAnalysisResult, setImageAnalysisResult] = useState(null);

  const [generatedResult, setGeneratedResult] = useState(null);
  const [reviewRating, setReviewRating] = useState(0);

  useEffect(() => {
    fetchProjects();
  }, []);

  const fetchProjects = async () => {
    try {
      const data = await apiClient.get('/projects');
      setProjects(data.projects);
    } catch (err) {
      // Handled by apiClient
    }
  };

  const createProject = async () => {
    console.log("Create project clicked, name:", newProjectName); // Debug
    if (!newProjectName) {
        toast({ variant: "destructive", title: "请输入项目名称" });
        return;
    }
    try {
      console.log("Sending request to /project..."); // Debug
      const data = await apiClient.post('/project', { name: newProjectName });
      console.log("Response:", data); // Debug
      
      if (data.success) {
        setNewProjectName('');
        await fetchProjects(); // Ensure this completes
        toast({ title: "项目已创建！" });
      } else {
        // Handle unexpected success: false with 200 OK
        toast({ variant: "destructive", title: "创建失败", description: data.message || "未知错误" });
      }
    } catch (err) {
       console.error("Create project error:", err); // Debug
       // Handled by apiClient but log here too
    }
  };

  const openProject = async (name) => {
    setLoading(true);
    try {
      const data = await apiClient.get(`/project/${name}`);
      setCurrentProject(data);
      // Initialize config from style guide if possible
      setPrismConfig(prev => ({
        ...prev,
        lighting: data.style.lighting_preference || "natural",
        speed: data.style.speed_preference || "normal"
      }));
      setView('project');
      setGeneratedResult(null);
      setSceneDesc('');
      setVideoUrl('');
      setVideoAnalysisResult(null);
      setImageFile(null);
      setImagePreview(null);
      setImageAnalysisResult(null);
    } catch (err) {
       // Handled
    } finally {
      setLoading(false);
    }
  };

  const handleConfigChange = (key, value) => {
      setPrismConfig(prev => ({ ...prev, [key]: value }));
  };

  const handleCharacterUpdate = async (updatedCharacter) => {
      if (!currentProject) return;
      try {
          await apiClient.post(`/project/${currentProject.name}/config`, {
              type: 'character',
              data: updatedCharacter
          });
          // Refresh project
          const data = await apiClient.get(`/project/${currentProject.name}`);
          setCurrentProject(data);
          toast({ title: "人物设定已更新" });
      } catch (err) {
          toast({ variant: "destructive", title: "更新失败", description: err.message });
      }
  };

  const analyzeVideoFile = async (file) => {
      setAnalyzingVideo(true);
      setVideoProcessingProgress(10);
      try {
          const processor = new VideoProcessor(8, 512); // 8 frames, 512px width
          const frames = await processor.extractFrames(file);
          setVideoProcessingProgress(50);
          
          const data = await apiClient.post('/analyze-video-file', { frames });
          if (data.success) {
              setVideoAnalysisResult(data.analysis);
              toast({ title: "视频文件解析成功", description: "已提取高频序列帧，运镜分析完成。" });
          } else {
              toast({ variant: "destructive", title: "解析失败", description: data.error });
          }
      } catch (err) {
          toast({ variant: "destructive", title: "处理错误", description: "无法读取视频文件" });
      } finally {
          setAnalyzingVideo(false);
          setVideoProcessingProgress(0);
      }
  };

  const handleVideoUpload = (e) => {
      const file = e.target.files[0];
      if (file) {
          if (file.size > 50 * 1024 * 1024) { // 50MB limit
              toast({ variant: "destructive", title: "文件过大", description: "请上传 50MB 以内的视频" });
              return;
          }
          setVideoFile(file);
          analyzeVideoFile(file);
      }
  };

  const analyzeVideo = async () => {
    if (!videoUrl) return;
    setAnalyzingVideo(true);
    try {
        const data = await apiClient.post('/analyze-video', { videoUrl });
        if (data.success) {
            setVideoAnalysisResult(data.analysis);
            toast({ title: "视频解析成功", description: "AI 已提取视频风格，请确认并应用。" });
        } else {
            toast({ variant: "destructive", title: "解析失败", description: data.error || "无法获取视频信息" });
        }
    } catch (err) {
        toast({ variant: "destructive", title: "解析错误", description: "请检查链接是否有效" });
    } finally {
        setAnalyzingVideo(false);
    }
  };

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      setImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result);
      };
      reader.readAsDataURL(file);
      // Reset analysis
      setImageAnalysisResult(null);
    }
  };

  const analyzeImage = async () => {
    if (!imagePreview) return;
    setAnalyzingImage(true);
    try {
      // Send base64 image to backend
      const data = await apiClient.post('/analyze-image', { imageBase64: imagePreview });
      if (data.success) {
        setImageAnalysisResult(data.analysis);
        toast({ title: "图片解析成功", description: "AI 已提取图片风格，请确认并应用。" });
      } else {
        toast({ variant: "destructive", title: "解析失败", description: data.error || "无法识别图片" });
      }
    } catch (err) {
      toast({ variant: "destructive", title: "解析错误", description: "请稍后重试" });
    } finally {
      setAnalyzingImage(false);
    }
  };

  const applyAnalysisToConfig = (analysisData) => {
      setPrismConfig(prev => ({
          ...prev,
          camera: analysisData.camera || prev.camera,
          lighting: analysisData.lighting || prev.lighting,
          atmosphere: analysisData.atmosphere || prev.atmosphere,
          physics: analysisData.physics !== undefined ? analysisData.physics : prev.physics,
          speed: analysisData.speed || prev.speed
      }));
      toast({ title: "配置已更新", description: "AI 分析结果已应用到六棱镜配置中。" });
  };

  const generatePreviewVideo = async () => {
      if (!generatedResult || !generatedResult.promptCN_Condensed) return;
      
      setIsGeneratingVideo(true);
      setPreviewVideoUrl(null);
      toast({ title: "视频生成任务已提交", description: "正在调用即梦 3.0 (720P) 引擎，预计耗时 1-2 分钟，请耐心等待..." });

      try {
          // Use the condensed prompt for video generation as it's optimized for this purpose
          const data = await apiClient.post('/generate-video-preview', { 
              prompt: generatedResult.promptCN_Condensed,
              prismConfig: prismConfig
          });

          if (data.success && data.videoUrl) {
              setPreviewVideoUrl(data.videoUrl);
              toast({ title: "视频生成成功！", description: "请在下方查看预览。" });
          } else {
              toast({ variant: "destructive", title: "生成失败", description: data.error || "未知错误" });
          }
      } catch (err) {
          toast({ variant: "destructive", title: "请求超时或错误", description: "请检查 API 配置或网络连接。" });
      } finally {
          setIsGeneratingVideo(false);
      }
  };

  const generatePrompt = async () => {
    if (!currentProject || !sceneDesc) {
        toast({ variant: "destructive", title: "缺少输入", description: "请输入场景描述。" });
        return;
    }
    setLoading(true);
    try {
      // We need to pass the prismConfig to the backend. 
      // NOTE: Currently backend generate.js relies on style_guide.json file.
      // To support dynamic overrides from UI, we would need to update backend.
      // For now, let's update the style_guide.json first via API, then generate.
      
      await apiClient.post(`/project/${currentProject.name}/config`, {
          type: 'style',
          data: {
              ...currentProject.style,
              lighting_preference: prismConfig.lighting,
              speed_preference: prismConfig.speed
              // Note: Backend generate.js needs updates to support camera/physics overrides if they aren't in style_guide
          }
      });

      const data = await apiClient.post('/generate', { 
        projectName: currentProject.name,
        sceneDescription: sceneDesc,
        useAI,
        model: selectedModel,
        prism: prismConfig,
        videoAnalysis: videoAnalysisResult, // Pass the analyzed video context
        imageAnalysis: imageAnalysisResult // Pass the analyzed image context
      });
      setGeneratedResult(data);
      setReviewRating(0);
      // Refresh project to update drafts list
      const updatedProject = await apiClient.get(`/project/${currentProject.name}`);
      setCurrentProject(updatedProject);
      
      toast({ title: "提示词已生成！", description: "请在右侧查看预览。" });

    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const reviewPrompt = async (rating) => {
    if (!generatedResult) return;
    try {
      const data = await apiClient.post('/review', {
        projectName: currentProject.name,
        filename: generatedResult.filename,
        rating: rating
      });
      if (data.success) {
        toast({ 
            title: "评价已提交", 
            description: data.addedToKB ? "🌟 已添加到知识库！" : "草稿已移至验证库。"
        });
        setReviewRating(rating);
      }
    } catch (err) {
      // Handled
    }
  };

  const copyToClipboard = (text) => {
      navigator.clipboard.writeText(text);
      toast({ title: "已复制到剪贴板" });
  };

  // --- Views ---

  if (view === 'list') {
    return (
      <div className="min-h-screen bg-background p-8 font-sans text-foreground">
        <div className="max-w-5xl mx-auto space-y-8">
          <header className="flex items-center justify-between border-b pb-6">
            <div>
                <h1 className="text-4xl font-extrabold tracking-tight lg:text-5xl">Media Prompt Generator</h1>
                <div className="mt-2 text-muted-foreground">基于“六棱镜”方法论的视频提示词生成器。</div>
            </div>
          </header>

          <div className="flex gap-4 items-end bg-muted/50 p-4 rounded-lg">
              <div className="grid gap-2 flex-1">
                <Input 
                    placeholder="新项目名称 (例如：赛博朋克_城市_宣传片)..." 
                    value={newProjectName}
                    onChange={(e) => setNewProjectName(e.target.value)}
                    className="bg-background"
                />
              </div>
              <Button onClick={createProject} size="lg">
                <Plus className="mr-2 h-4 w-4" /> 创建项目
              </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {projects.map(p => (
              <Card key={p} className="group hover:shadow-xl transition-all cursor-pointer border-l-4 border-l-transparent hover:border-l-primary" onClick={() => openProject(p)}>
                <CardHeader>
                    <CardTitle className="flex items-center justify-between">
                        {p}
                        <ChevronRight className="h-5 w-5 text-muted-foreground group-hover:translate-x-1 transition-transform" />
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="text-sm text-muted-foreground">点击进入工作台</div>
                </CardContent>
              </Card>
            ))}
            {projects.length === 0 && (
              <div className="col-span-full text-center py-12 text-muted-foreground border-2 border-dashed rounded-lg">
                未找到项目。请在上方创建一个新项目以开始。
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background font-sans text-foreground flex flex-col">
        {/* Header */}
        <header className="flex items-center gap-4 border-b px-6 py-3 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-10">
          <Button variant="ghost" size="icon" onClick={() => setView('list')}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex-1">
            <h1 className="text-xl font-bold flex items-center gap-2">
                {currentProject?.name}
                {currentProject?.style?.template && (
                  <span className="text-xs font-normal text-muted-foreground px-2 py-0.5 rounded-full bg-muted">
                      {currentProject.style.template}
                  </span>
                )}
            </h1>
          </div>
          <div className="flex items-center gap-2">
             <Button variant="outline" size="sm" onClick={() => window.open('http://localhost:3001/api/projects', '_blank')}>
                API 状态
             </Button>
          </div>
        </header>

        {/* Main Workspace */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-0">
          
          {/* Left: Configuration (5 cols) */}
          <div className="lg:col-span-5 border-r bg-muted/10 p-6 overflow-y-auto max-h-[calc(100vh-65px)]">
             <div className="space-y-6">
                
                {/* 1. Action Input */}
                <div className="space-y-2">
                    <label className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                        场景描述 (S - 动作/剧情)
                    </label>
                    <Textarea 
                        className="min-h-[100px] text-base resize-none"
                        placeholder="描述画面动作... (例如：未来城市的街道上，霓虹灯闪烁，行人匆匆...)"
                        value={sceneDesc}
                        onChange={(e) => setSceneDesc(e.target.value)}
                    />
                </div>

                {/* 1.2 Character Assets (New) */}
                <CharacterAssets 
                    character={currentProject?.character} 
                    onUpdate={handleCharacterUpdate}
                />

                {/* 1.5 Video Reference Input */}
                <div className="space-y-2">
                    <label className="text-sm font-medium leading-none flex items-center gap-2">
                        <Video className="h-4 w-4" /> 视频参考
                    </label>
                    <div className="flex gap-2 items-center">
                        {/* URL Input */}
                        <Input 
                            placeholder="粘贴链接 (YouTube/Bilibili)..." 
                            value={videoUrl}
                            onChange={(e) => setVideoUrl(e.target.value)}
                            className="bg-background text-sm flex-1"
                        />
                        <Button 
                            variant="secondary" 
                            size="sm" 
                            onClick={analyzeVideo} 
                            disabled={!videoUrl || analyzingVideo}
                        >
                            {analyzingVideo && !videoFile ? <RefreshCw className="h-4 w-4 animate-spin" /> : "解析链接"}
                        </Button>

                        {/* File Upload */}
                        <div className="border-l pl-2 ml-2 flex items-center">
                            <input 
                                type="file" 
                                ref={videoInputRef} 
                                className="hidden" 
                                accept="video/*"
                                onChange={handleVideoUpload}
                            />
                            <Button 
                                variant="outline" 
                                size="sm" 
                                onClick={() => videoInputRef.current?.click()}
                                disabled={analyzingVideo}
                                className={cn("gap-2", videoFile ? "border-green-500 text-green-600" : "")}
                            >
                                {analyzingVideo && videoFile ? (
                                    <RefreshCw className="h-4 w-4 animate-spin" />
                                ) : (
                                    <Film className="h-4 w-4" />
                                )}
                                {videoFile ? "已选视频" : "上传文件"}
                            </Button>
                        </div>
                    </div>
                    
                    {analyzingVideo && videoFile && (
                        <div className="text-xs text-muted-foreground animate-pulse">
                            正在提取关键帧序列 ({videoProcessingProgress}%)...
                        </div>
                    )}

                    {videoAnalysisResult && videoAnalysisResult.data && (
                        <AnalysisEditor 
                            analysisData={videoAnalysisResult.data} 
                            type="Video"
                            onApply={applyAnalysisToConfig}
                            onRetry={analyzeVideo}
                            isRetrying={analyzingVideo}
                        />
                    )}
                    {videoAnalysisResult && !videoAnalysisResult.data && (
                        <div className="text-xs p-3 rounded bg-green-50 border border-green-200 text-green-800 animate-in fade-in">
                            <div className="font-semibold mb-1 flex items-center gap-1">
                                <Check className="h-3 w-3" /> 已提取风格：
                            </div>
                            <div className="line-clamp-3 opacity-90">
                                {videoAnalysisResult.summary || "视频风格已就绪"}
                            </div>
                        </div>
                    )}
                </div>

                {/* 1.6 Image Reference Input */}
                <div className="space-y-2">
                    <label className="text-sm font-medium leading-none flex items-center gap-2">
                        <ImageIcon className="h-4 w-4" /> 图片参考
                    </label>
                    <div className="flex gap-2 items-start">
                        <div 
                            className="flex-1 h-20 border-2 border-dashed rounded-md flex flex-col items-center justify-center cursor-pointer hover:bg-muted/50 transition-colors bg-background"
                            onClick={() => fileInputRef.current?.click()}
                        >
                            <input 
                                type="file" 
                                ref={fileInputRef} 
                                className="hidden" 
                                accept="image/*"
                                onChange={handleImageUpload}
                            />
                            {imagePreview ? (
                                <img src={imagePreview} alt="Preview" className="h-full w-full object-cover rounded-md opacity-80" />
                            ) : (
                                <>
                                    <Upload className="h-5 w-5 text-muted-foreground mb-1" />
                                    <span className="text-xs text-muted-foreground">点击上传图片</span>
                                </>
                            )}
                        </div>
                        <Button 
                            variant="secondary" 
                            size="sm" 
                            className="h-20 w-24 flex-col gap-1"
                            onClick={analyzeImage} 
                            disabled={!imagePreview || analyzingImage}
                        >
                            {analyzingImage ? <RefreshCw className="h-5 w-5 animate-spin" /> : <Star className="h-5 w-5" />}
                            <span>{analyzingImage ? "分析中" : "解析图片"}</span>
                        </Button>
                    </div>
                    {imageAnalysisResult && imageAnalysisResult.data && (
                        <AnalysisEditor 
                            analysisData={imageAnalysisResult.data} 
                            type="Image"
                            onApply={applyAnalysisToConfig}
                            onRetry={analyzeImage}
                            isRetrying={analyzingImage}
                        />
                    )}
                </div>

                {/* 2. Prism Configuration Component */}
                <div className="h-[500px]">
                    <PrismConfig 
                        config={prismConfig} 
                        onChange={handleConfigChange} 
                        character={currentProject?.character}
                    />
                </div>

                {/* Generate Button */}
                <div className="space-y-4">
                    <div className="rounded-lg border p-3 bg-background space-y-3">
                        <div className="flex items-center justify-between">
                            <div className="space-y-0.5">
                                <Label className="text-base font-medium">AI 智能优化</Label>
                                <div className="text-xs text-muted-foreground">使用大模型重写并增强提示词</div>
                            </div>
                            <Switch
                                checked={useAI}
                                onCheckedChange={setUseAI}
                            />
                        </div>
                        
                        {useAI && (
                            <div className="animate-in fade-in slide-in-from-top-2 pt-2 border-t">
                                <Label className="text-xs font-medium mb-1.5 block">选择模型</Label>
                                <Select value={selectedModel} onValueChange={setSelectedModel}>
                                    <SelectTrigger className="h-8">
                                        <SelectValue placeholder="选择模型" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="doubao-pro">豆包 Pro (推荐)</SelectItem>
                                        <SelectItem value="claude-3-5-sonnet">Claude 3.5 Sonnet</SelectItem>
                                        <SelectItem value="gpt-4o">GPT-4o</SelectItem>
                                        <SelectItem value="deepseek-chat">DeepSeek V3</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        )}
                    </div>
                    <Button onClick={generatePrompt} disabled={loading} size="lg" className="w-full text-lg shadow-lg shadow-primary/20">
                        {loading ? <RefreshCw className="mr-2 h-5 w-5 animate-spin" /> : <Play className="mr-2 h-5 w-5 fill-current" />}
                        生成提示词
                    </Button>
                </div>
             </div>
          </div>

          {/* Right: Preview & Review (7 cols) */}
          <div className="lg:col-span-7 p-6 bg-background overflow-y-auto max-h-[calc(100vh-65px)]">
            <div className="max-w-3xl mx-auto space-y-8">
                
                {/* 1. Media Workbench (Always Visible) */}
                <MediaWorkbench 
                    projectName={currentProject?.name}
                    prompt={generatedResult?.promptCN_Condensed || generatedResult?.promptCN || ""} 
                    prismConfig={prismConfig}
                    character={currentProject?.character}
                />

                {/* 2. Generated Results (If available) */}
                {generatedResult && (
                  <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                    
                    {/* Condensed Chinese Prompt */}
                    <Card className="border-primary/20 shadow-sm bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/20 dark:to-indigo-950/20">
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium text-primary flex items-center gap-2">
                                <Star className="h-4 w-4 fill-yellow-500 text-yellow-500" />
                                导演精简版 (中文)
                            </CardTitle>
                            <Button variant="ghost" size="sm" onClick={() => copyToClipboard(generatedResult.promptCN_Condensed)}>
                                <Copy className="h-4 w-4 mr-1" /> 复制
                            </Button>
                        </CardHeader>
                        <CardContent className="p-4">
                            <div className="whitespace-pre-wrap font-medium text-base leading-relaxed text-foreground">
                                {generatedResult.promptCN_Condensed || generatedResult.promptCN}
                            </div>
                        </CardContent>
                    </Card>

                    {/* English Prompt */}
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 bg-muted/30">
                            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                                AI 提示词 (英文/Runway)
                            </CardTitle>
                            <Button variant="ghost" size="sm" onClick={() => copyToClipboard(generatedResult.promptEN)}>
                                <Copy className="h-4 w-4 mr-1" /> 复制
                            </Button>
                        </CardHeader>
                        <CardContent className="p-4">
                            <div className="whitespace-pre-wrap font-mono text-sm leading-relaxed text-muted-foreground">{generatedResult.promptEN}</div>
                        </CardContent>
                    </Card>

                    {/* Technical Specs */}
                    <Card className="opacity-80">
                         <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 bg-muted/30">
                            <CardTitle className="text-sm font-medium text-muted-foreground">技术参数详解</CardTitle>
                        </CardHeader>
                        <CardContent className="p-4">
                            <div className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-muted-foreground">{generatedResult.promptCN}</div>
                        </CardContent>
                    </Card>

                    {/* Review Section */}
                    <Card className="border-dashed">
                      <CardContent className="flex items-center justify-between p-6">
                        <div className="space-y-1">
                            <span className="font-semibold block">评价结果</span>
                            <span className="text-xs text-muted-foreground">高分 (4-5) 将会被加入知识库</span>
                        </div>
                        <div className="flex gap-2">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              key={star}
                              onClick={() => reviewPrompt(star)}
                              className={cn(
                                  "p-2 rounded-full transition-all hover:bg-muted", 
                                  reviewRating >= star ? "text-yellow-500 scale-110" : "text-gray-300 hover:text-gray-400"
                              )}
                            >
                              <Star className={cn("h-8 w-8", reviewRating >= star && "fill-current")} />
                            </button>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                )}

                {/* Recent History */}
                {currentProject?.recentDrafts?.length > 0 && (
                    <div className="pt-8 border-t">
                        <h3 className="text-sm font-medium mb-4 text-muted-foreground">历史草稿</h3>
                        <div className="grid grid-cols-2 gap-2">
                            {currentProject.recentDrafts.map((draft) => (
                                <div key={draft} className="text-xs p-3 rounded border bg-card hover:bg-accent cursor-pointer truncate transition-colors">
                                    {draft}
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>
          </div>
        </div>
    </div>
  );
}

export default App
