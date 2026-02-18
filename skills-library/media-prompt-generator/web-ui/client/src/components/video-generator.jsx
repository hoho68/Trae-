import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { Film, Upload, RefreshCw, Check, X, Image as ImageIcon } from "lucide-react";
import { apiClient } from '@/lib/api';
import { useToast } from '@/components/ui/use-toast';
import { cn } from '@/lib/utils';

export function VideoGenerator({ prompt, prismConfig }) {
    const { toast } = useToast();
    const [activeTab, setActiveTab] = useState("t2v");
    const [startImage, setStartImage] = useState(null); // Base64
    const [endImage, setEndImage] = useState(null); // Base64
    const [startImagePreview, setStartImagePreview] = useState(null);
    const [endImagePreview, setEndImagePreview] = useState(null);
    
    // Task State
    const [taskId, setTaskId] = useState(null);
    const [status, setStatus] = useState("idle"); // idle, submitting, queued, processing, success, failed
    const [progress, setProgress] = useState(0);
    const [videoUrl, setVideoUrl] = useState(null);
    const [errorMsg, setErrorMsg] = useState(null);

    // File Input Refs
    const startInputRef = useRef(null);
    const endInputRef = useRef(null);

    // Auto-update prompt when prop changes
    const [editablePrompt, setEditablePrompt] = useState(prompt || "");
    useEffect(() => {
        if (prompt) setEditablePrompt(prompt);
    }, [prompt]);

    // Handle Image Upload
    const handleImageUpload = (e, type) => {
        const file = e.target.files[0];
        if (!file) return;
        
        const reader = new FileReader();
        reader.onloadend = () => {
            const base64 = reader.result;
            if (type === 'start') {
                setStartImage(base64);
                setStartImagePreview(base64);
                setActiveTab("i2v"); // Auto switch
            } else {
                setEndImage(base64);
                setEndImagePreview(base64);
            }
        };
        reader.readAsDataURL(file);
    };

    const clearImage = (type) => {
        if (type === 'start') {
            setStartImage(null);
            setStartImagePreview(null);
        } else {
            setEndImage(null);
            setEndImagePreview(null);
        }
    };

    // Submit Task
    const handleSubmit = async () => {
        if (!editablePrompt) {
            toast({ variant: "destructive", title: "提示词不能为空" });
            return;
        }
        
        setStatus("submitting");
        setProgress(5);
        setErrorMsg(null);
        setVideoUrl(null);

        try {
            const payload = {
                prompt: editablePrompt,
                prismConfig: prismConfig || {},
                startImageBase64: activeTab === 'i2v' ? startImage : null,
                endImageBase64: activeTab === 'i2v' ? endImage : null
            };

            const data = await apiClient.post('/generate-video-task', payload);
            
            if (data.success && data.taskId) {
                setTaskId(data.taskId);
                setStatus("queued");
                setProgress(10);
                toast({ title: "任务已提交", description: "进入生成队列，请耐心等待..." });
            } else {
                throw new Error(data.error || "Submission failed");
            }
        } catch (err) {
            setStatus("failed");
            setErrorMsg(err.message);
            toast({ variant: "destructive", title: "提交失败", description: err.message });
        }
    };

    // Poll Status
    useEffect(() => {
        let interval;
        if (taskId && (status === "queued" || status === "processing")) {
            interval = setInterval(async () => {
                try {
                    const data = await apiClient.get(`/video-task/${taskId}`);
                    
                    if (data.success) {
                        if (data.status === "success") {
                            setVideoUrl(data.videoUrl);
                            setStatus("success");
                            setProgress(100);
                            toast({ title: "生成成功！", description: "视频已就绪" });
                            clearInterval(interval);
                        } else if (data.status === "failed") {
                            setStatus("failed");
                            setErrorMsg(data.error || "Generation failed");
                            clearInterval(interval);
                        } else {
                            // Processing
                            setStatus("processing");
                            setProgress(prev => Math.min(prev + 5, 95)); // Fake progress
                        }
                    }
                } catch (err) {
                    console.error("Polling error", err);
                }
            }, 3000);
        }
        return () => clearInterval(interval);
    }, [taskId, status]);

    return (
        <Card className="mt-8 border-l-4 border-l-purple-500 shadow-lg bg-slate-50/50">
            <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-lg">
                    <Film className="h-5 w-5 text-purple-600" />
                    即梦 AI 视频生成 (Jimeng 3.0)
                </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
                <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                    <TabsList className="grid w-full grid-cols-2">
                        <TabsTrigger value="t2v">文生视频 (Text-to-Video)</TabsTrigger>
                        <TabsTrigger value="i2v">图生视频 (Image-to-Video)</TabsTrigger>
                    </TabsList>
                    
                    <div className="mt-4 space-y-4">
                        {/* Prompt Input */}
                        <div className="space-y-2">
                            <Label>提示词 (Prompt)</Label>
                            <Input 
                                value={editablePrompt} 
                                onChange={(e) => setEditablePrompt(e.target.value)}
                                className="font-medium"
                                placeholder="输入视频描述..."
                            />
                        </div>

                        {/* Image Uploads (Only for I2V) */}
                        <TabsContent value="i2v" className="space-y-4 animate-in fade-in slide-in-from-top-2">
                            <div className="grid grid-cols-2 gap-4">
                                {/* Start Frame */}
                                <div className="space-y-2">
                                    <Label className="flex items-center gap-2">
                                        首帧 (Start Frame) <span className="text-red-500">*</span>
                                    </Label>
                                    <div 
                                        className={cn(
                                            "h-32 border-2 border-dashed rounded-md flex flex-col items-center justify-center cursor-pointer relative hover:bg-muted/50 transition-colors bg-background",
                                            !startImagePreview && "border-muted-foreground/25"
                                        )}
                                        onClick={() => !startImagePreview && startInputRef.current?.click()}
                                    >
                                        <input 
                                            type="file" 
                                            ref={startInputRef} 
                                            className="hidden" 
                                            accept="image/*"
                                            onChange={(e) => handleImageUpload(e, 'start')}
                                        />
                                        {startImagePreview ? (
                                            <>
                                                <img src={startImagePreview} alt="Start" className="h-full w-full object-cover rounded-md opacity-90" />
                                                <Button 
                                                    variant="destructive" 
                                                    size="icon" 
                                                    className="absolute top-1 right-1 h-6 w-6 rounded-full"
                                                    onClick={(e) => { e.stopPropagation(); clearImage('start'); }}
                                                >
                                                    <X className="h-3 w-3" />
                                                </Button>
                                            </>
                                        ) : (
                                            <>
                                                <ImageIcon className="h-6 w-6 text-muted-foreground mb-1" />
                                                <span className="text-xs text-muted-foreground">点击上传首帧</span>
                                            </>
                                        )}
                                    </div>
                                </div>

                                {/* End Frame */}
                                <div className="space-y-2">
                                    <Label className="flex items-center gap-2">
                                        尾帧 (End Frame) <span className="text-xs text-muted-foreground">(可选)</span>
                                    </Label>
                                    <div 
                                        className={cn(
                                            "h-32 border-2 border-dashed rounded-md flex flex-col items-center justify-center cursor-pointer relative hover:bg-muted/50 transition-colors bg-background",
                                            !endImagePreview && "border-muted-foreground/25"
                                        )}
                                        onClick={() => !endImagePreview && endInputRef.current?.click()}
                                    >
                                        <input 
                                            type="file" 
                                            ref={endInputRef} 
                                            className="hidden" 
                                            accept="image/*"
                                            onChange={(e) => handleImageUpload(e, 'end')}
                                        />
                                        {endImagePreview ? (
                                            <>
                                                <img src={endImagePreview} alt="End" className="h-full w-full object-cover rounded-md opacity-90" />
                                                <Button 
                                                    variant="destructive" 
                                                    size="icon" 
                                                    className="absolute top-1 right-1 h-6 w-6 rounded-full"
                                                    onClick={(e) => { e.stopPropagation(); clearImage('end'); }}
                                                >
                                                    <X className="h-3 w-3" />
                                                </Button>
                                            </>
                                        ) : (
                                            <>
                                                <ImageIcon className="h-6 w-6 text-muted-foreground mb-1" />
                                                <span className="text-xs text-muted-foreground">点击上传尾帧</span>
                                            </>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </TabsContent>

                        {/* Camera Info */}
                        <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/30 p-2 rounded">
                            <span className="font-semibold">当前运镜:</span> 
                            {prismConfig?.camera || "默认 (Default)"}
                            <span className="mx-2">|</span>
                            <span className="font-semibold">生成模式:</span>
                            {activeTab === 't2v' ? '文生视频' : (endImage ? '图生视频 (首尾帧)' : '图生视频 (首帧)')}
                        </div>

                        {/* Action Button */}
                        {!videoUrl && (
                            <Button 
                                onClick={handleSubmit} 
                                disabled={status === "submitting" || status === "queued" || status === "processing"} 
                                className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white shadow-md transition-all h-12 text-base"
                            >
                                {status === "submitting" || status === "queued" || status === "processing" ? (
                                    <>
                                        <RefreshCw className="mr-2 h-5 w-5 animate-spin" />
                                        {status === "queued" ? "排队中..." : "生成中 (约60s)..."}
                                    </>
                                ) : (
                                    <>
                                        <Film className="mr-2 h-5 w-5" />
                                        立即生成视频
                                    </>
                                )}
                            </Button>
                        )}

                        {/* Progress Bar */}
                        {(status === "queued" || status === "processing") && (
                            <div className="space-y-1">
                                <Progress value={progress} className="h-2" />
                                <p className="text-xs text-center text-muted-foreground">AI 正在绘制每一帧，请勿关闭页面...</p>
                            </div>
                        )}

                        {/* Result Player */}
                        {videoUrl && (
                            <div className="space-y-2 animate-in fade-in slide-in-from-top-4">
                                <div className="relative rounded-lg overflow-hidden border bg-black aspect-video shadow-xl group">
                                    <video 
                                        src={videoUrl} 
                                        controls 
                                        className="w-full h-full"
                                        autoPlay
                                        loop
                                    />
                                </div>
                                <div className="flex justify-between items-center p-2 bg-green-50 border border-green-100 rounded">
                                    <span className="text-sm text-green-700 flex items-center gap-2 font-medium">
                                        <Check className="h-4 w-4" /> 生成成功
                                    </span>
                                    <div className="flex gap-2">
                                        <Button variant="outline" size="sm" onClick={() => { setVideoUrl(null); setStatus("idle"); }}>
                                            重置
                                        </Button>
                                        <Button size="sm" asChild>
                                            <a href={videoUrl} target="_blank" rel="noreferrer" download="generated_video.mp4">
                                                下载视频
                                            </a>
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Error Message */}
                        {status === "failed" && (
                            <div className="p-3 bg-red-50 border border-red-200 rounded text-red-600 text-sm flex items-center gap-2">
                                <X className="h-4 w-4" />
                                生成失败: {errorMsg}
                            </div>
                        )}
                    </div>
                </Tabs>
            </CardContent>
        </Card>
    );
}
