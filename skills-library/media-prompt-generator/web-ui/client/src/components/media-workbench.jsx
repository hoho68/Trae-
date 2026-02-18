import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { Film, Upload, RefreshCw, Check, X, Image as ImageIcon, Layout, Download, Save, UserPlus } from "lucide-react";
import { apiClient } from '@/lib/api';
import { useToast } from '@/components/ui/use-toast';
import { cn } from '@/lib/utils';
import axios from 'axios';

// Re-import path for frontend usage? No, path is Node.js. We just use string manip.
// But we used path.join in previous step. Let's fix that.
const path = { join: (...args) => args.join('/') }; // Simple polyfill for frontend

export function MediaWorkbench({ prompt, prismConfig, character, projectName }) {
    console.log("Rendering MediaWorkbench");
    const { toast } = useToast();
    
    // --- State: Media Type ---
    const [mediaType, setMediaType] = useState("video"); // 'video' | 'image'
    const [activeTab, setActiveTab] = useState("t2v"); // 't2v'|'i2v' or 't2i'|'i2i'
    
    // --- State: Common ---
    const [editablePrompt, setEditablePrompt] = useState(prompt || "");
    const [status, setStatus] = useState("idle");
    const [progress, setProgress] = useState(0);
    const [errorMsg, setErrorMsg] = useState(null);
    const [taskId, setTaskId] = useState(null);
    const [elapsedTime, setElapsedTime] = useState(0);
    const abortControllerRef = useRef(null);

    // --- State: Video ---
    const [videoUrl, setVideoUrl] = useState(null);
    const [startImage, setStartImage] = useState(null);
    const [endImage, setEndImage] = useState(null);
    const [startImagePreview, setStartImagePreview] = useState(null);
    const [endImagePreview, setEndImagePreview] = useState(null);

    // --- State: Image ---
    const [imageUrl, setImageUrl] = useState(null);
    const [refImages, setRefImages] = useState([]); 
    const [refImagePreview, setRefImagePreview] = useState(null);

    // Refs
    const startInputRef = useRef(null);
    const endInputRef = useRef(null);
    const refInputRef = useRef(null);
    
    // --- Upload Logic (Axios + Multer) ---
    const [uploadProgress, setUploadProgress] = useState(0);

    const handleUpload = async (e, type) => {
        const files = Array.from(e.target.files);
        if (files.length === 0) return;

        // Reset progress
        setUploadProgress(0);
        setStatus("submitting"); // Show some activity

        for (const file of files) {
            const formData = new FormData();
            formData.append('file', file);

            try {
                // Use relative path directly, let Vite proxy handle it
                const res = await axios.post('/api/upload', formData, {
                    onUploadProgress: (progressEvent) => {
                        const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
                        setUploadProgress(percentCompleted);
                        // Optional: Show granular toast progress
                    }
                });

                const data = res.data;
                if (data.success) {
                    const fileObj = {
                        url: data.url, // Relative URL (/uploads/...) proxied by Vite
                        path: data.filename, // Filename for backend reference
                        name: data.originalName,
                        type: file.type
                    };

                    if (type === 'ref') {
                        setRefImages(prev => [...prev, fileObj].slice(0, 14));
                        toast({ title: "上传成功", description: file.name });
                    } else if (type === 'start') {
                        setStartImage(fileObj.path);
                        setStartImagePreview(fileObj.url);
                    } else if (type === 'end') {
                        setEndImage(fileObj.path);
                        setEndImagePreview(fileObj.url);
                    }
                }
            } catch (err) {
                console.error("Upload failed:", err);
                toast({ variant: "destructive", title: "上传失败", description: err.message });
            }
        }
        
        setStatus("idle");
        setUploadProgress(0);
        e.target.value = ''; // Reset input
    };

    const clearImage = (type, index = -1) => {
        if (type === 'start') { setStartImage(null); setStartImagePreview(null); }
        if (type === 'end') { setEndImage(null); setEndImagePreview(null); }
        if (type === 'ref') {
            if (index === -1) {
                setRefImages([]);
            } else {
                setRefImages(prev => prev.filter((_, i) => i !== index));
            }
        }
    };

    // Handle Save Asset to Project
    const handleSaveToProject = async () => {
        const url = videoUrl || imageUrl;
        if (!url || !projectName) return;
        
        try {
            // Save to server
            const saveRes = await apiClient.post('/save-asset', {
                projectName,
                type: mediaType,
                url: url
            });
            
            if (saveRes.success) {
                toast({ title: "已归档", description: `文件已保存至项目 assets/generated 目录。` });
                
                // Also trigger local download
                const link = document.createElement('a');
                link.href = url;
                link.download = saveRes.filename; // Use server-generated timestamp filename
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
            }
        } catch (err) {
            toast({ variant: "destructive", title: "保存失败", description: err.message });
        }
    };

    // Handle Add to Character Asset
    const handleAddToAssets = async () => {
        const url = videoUrl || imageUrl;
        if (!url || !projectName) return;
        
        // Only images can be added to character assets for now
        if (mediaType !== 'image') {
             toast({ variant: "destructive", title: "不支持的类型", description: "目前仅支持将图片添加为人物参考。" });
             return;
        }

        try {
            const res = await apiClient.post(`/project/${projectName}/add-character-asset`, {
                assetUrl: url
            });
            if (res.success) {
                toast({ title: "已添加", description: "该图片已加入人物资产包，下次生成将自动参考。" });
            }
        } catch (err) {
            toast({ variant: "destructive", title: "添加失败", description: err.message });
        }
    };

    // Cancel Handler
    const handleCancel = () => {
        if (abortControllerRef.current) {
            abortControllerRef.current.abort();
            abortControllerRef.current = null;
        }
        setStatus("idle");
        setTaskId(null);
        setElapsedTime(0);
        toast({ title: "已取消", description: "任务已手动终止" });
    };

    // Submit Handler
    const handleSubmit = async () => {
        if (!editablePrompt) {
            toast({ variant: "destructive", title: "提示词不能为空" });
            return;
        }

        // Init AbortController
        abortControllerRef.current = new AbortController();

        setStatus("submitting");
        setProgress(5);
        setErrorMsg(null);
        setVideoUrl(null);
        setImageUrl(null);
        setElapsedTime(0); // Reset timer
        setTaskId(null);

        // Inject character description if available
        let finalPrompt = editablePrompt;
        if (character?.description) {
            finalPrompt = `${editablePrompt} [人物特征保持: ${character.description}]`;
        }

        // Auto-fill reference image from character asset if in I2I mode and no image uploaded
        let effectiveRefImages = [...refImages];
        if (mediaType === 'image' && activeTab === 'i2i' && effectiveRefImages.length === 0 && character?.reference_images?.length > 0) {
            // Use character assets if no upload provided
            const toAdd = character.reference_images.slice(0, 14);
            effectiveRefImages = [...effectiveRefImages, ...toAdd];
            toast({ title: "自动引用", description: "已自动使用资产包图片作为参考。" });
        }

        // Auto-fill start image for video generation (BOTH T2V and I2V) from character asset if empty
        // This effectively turns T2V into I2V using the asset pack as a base for consistency
        let effectiveStartImage = startImage;
        if (mediaType === 'video' && !effectiveStartImage && character?.reference_images?.length > 0) {
            effectiveStartImage = character.reference_images[0];
            toast({ title: "自动引用", description: "已自动使用资产包第一张图作为视频首帧参考，以确保人物一致性。" });
        }

        try {
            let endpoint = "";
            let payload = {};

            if (mediaType === 'video') {
                endpoint = "/generate-video-task";
                payload = {
                    prompt: finalPrompt,
                    prismConfig: prismConfig || {},
                    startImageBase64: effectiveStartImage, // Use effective start image (from upload or asset pack)
                    endImageBase64: activeTab === 'i2v' ? endImage : null
                };
            } else {
                endpoint = "/generate-image-task";
                // Prepare reference images
                // If they are new uploads, they have {path}. If they are legacy base64 strings (e.g. from asset pack), they are strings.
                // We need to separate them.
                const refPaths = [];
                const refBase64s = [];
                
                // Handle uploaded images (refImages is mixed array)
                if (effectiveRefImages && effectiveRefImages.length > 0) {
                     effectiveRefImages.forEach(img => {
                         if (typeof img === 'string') {
                             refBase64s.push(img); // Asset pack or legacy
                         } else if (img && img.path) {
                             refPaths.push(img.path); // New efficient upload
                         }
                     });
                }
                
                payload = {
                    prompt: finalPrompt,
                    referenceImageBase64s: refBase64s.length > 0 ? refBase64s : null,
                    referenceImagePaths: refPaths.length > 0 ? refPaths : null
                };
            }

            // Pass signal to axios/fetch if supported, but apiClient wrapper might not expose it easily.
            // For now, we handle cancellation by ignoring the result if status changed.
            const data = await apiClient.post(endpoint, payload);
            
            // Check if cancelled during await
            if (status === 'idle') return;

            if (data.success && data.taskId) {
                setTaskId(data.taskId);
                setStatus("queued");
                setProgress(10);
                toast({ title: "任务已提交", description: character?.description ? "已自动注入人物特征锁定。" : "进入生成队列..." });
            } else {
                throw new Error(data.error || "提交失败");
            }
        } catch (err) {
            if (status === 'idle') return; // Ignore errors after cancel
            setStatus("failed");
            setErrorMsg(err.message);
            toast({ variant: "destructive", title: "提交失败", description: err.message });
        }
    };

    // Polling Logic & Timer
    useEffect(() => {
        let interval;
        let timerInterval;

        // Start timer when submitting OR polling
        if (taskId && (status === "queued" || status === "processing") || status === "submitting") {
            timerInterval = setInterval(() => {
                setElapsedTime(prev => prev + 1);
            }, 1000);
        }

        if (taskId && (status === "queued" || status === "processing")) {
            // Dynamic polling interval: start fast (3s), then slow down (5s after 30s)
            const pollInterval = elapsedTime > 30 ? 5000 : 3000;

            interval = setInterval(async () => {
                try {
                    const endpoint = mediaType === 'video' ? `/video-task/${taskId}` : `/image-task/${taskId}`;
                    const data = await apiClient.get(endpoint);
                    
                    if (data.success) {
                        if (data.status === "success") {
                            if (mediaType === 'video') setVideoUrl(data.videoUrl);
                            else setImageUrl(data.imageUrl);
                            
                            setStatus("success");
                            setProgress(100);
                            toast({ title: "生成成功！", description: `耗时 ${elapsedTime} 秒` });
                            clearInterval(interval);
                            clearInterval(timerInterval);
                        } else if (data.status === "failed") {
                            setStatus("failed");
                            setErrorMsg(data.error || "生成失败");
                            clearInterval(interval);
                            clearInterval(timerInterval);
                        } else {
                            setStatus("processing");
                            // Smoother progress simulation
                            setProgress(prev => {
                                if (prev < 30) return prev + 5;
                                if (prev < 80) return prev + 1;
                                if (prev < 95) return prev + 0.2;
                                return prev;
                            });
                        }
                    }
                } catch (err) {
                    console.error("Polling error", err);
                    // Don't stop polling on transient network errors, just log
                }
            }, pollInterval);
        }
        return () => {
            clearInterval(interval);
            clearInterval(timerInterval);
        };
    }, [taskId, status, mediaType, elapsedTime]); // Depend on elapsedTime to update poll interval

    // Helper to format time message
    const getStatusMessage = () => {
        if (status === "submitting") {
             if (elapsedTime > 20) return "正在上传大量素材，请稍候...";
             return "正在提交任务...";
        }
        if (elapsedTime > 60) return "多图参考生成较慢，可能需要 1-3 分钟，请耐心等待...";
        if (elapsedTime > 30) return "AI 正在努力绘制细节，请稍候...";
        return "AI 正在绘制，请稍候...";
    };

    return (
        <Card className="mt-8 border-l-4 border-l-indigo-500 shadow-lg bg-slate-50/50">
            <CardHeader className="pb-2 flex flex-row items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-lg">
                    <Layout className="h-5 w-5 text-indigo-600" />
                    即梦全媒体工作台
                </CardTitle>
                <div className="flex bg-muted rounded-lg p-1">
                    <button 
                        onClick={() => { setMediaType('video'); setActiveTab('t2v'); }}
                        className={cn("px-3 py-1 text-xs font-medium rounded-md transition-all", mediaType === 'video' ? "bg-white shadow text-indigo-600" : "text-muted-foreground")}
                    >
                        视频生成
                    </button>
                    <button 
                        onClick={() => { setMediaType('image'); setActiveTab('t2i'); }}
                        className={cn("px-3 py-1 text-xs font-medium rounded-md transition-all", mediaType === 'image' ? "bg-white shadow text-indigo-600" : "text-muted-foreground")}
                    >
                        图片生成
                    </button>
                </div>
            </CardHeader>
            <CardContent className="space-y-4">
                
                {/* --- VIDEO MODE --- */}
                {mediaType === 'video' && (
                    <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                        <TabsList className="grid w-full grid-cols-2">
                            <TabsTrigger value="t2v">文生视频</TabsTrigger>
                            <TabsTrigger value="i2v">图生视频</TabsTrigger>
                        </TabsList>
                        
                        <div className="mt-4 space-y-4">
                            <div className="space-y-2">
                                <Label>提示词</Label>
                                <Input value={editablePrompt} onChange={(e) => setEditablePrompt(e.target.value)} className="font-medium" />
                            </div>

                            <TabsContent value="i2v" className="space-y-4 animate-in fade-in">
                                <div className="grid grid-cols-2 gap-4">
                                    {/* Start Frame */}
                                    <div className="space-y-2">
                                        <Label className="flex items-center gap-2">首帧 <span className="text-red-500">*</span></Label>
                                        <div className="h-32 border-2 border-dashed rounded-md flex flex-col items-center justify-center cursor-pointer relative bg-background" onClick={() => !startImagePreview && startInputRef.current?.click()}>
                                            <input type="file" ref={startInputRef} className="hidden" accept="image/*" onChange={(e) => handleUpload(e, 'start')} />
                                            {startImagePreview ? (
                                                <>
                                                    <img src={startImagePreview} className="h-full w-full object-cover rounded-md opacity-90" />
                                                    <Button variant="destructive" size="icon" className="absolute top-1 right-1 h-6 w-6" onClick={(e) => { e.stopPropagation(); clearImage('start'); }}><X className="h-3 w-3" /></Button>
                                                </>
                                            ) : (
                                                <><ImageIcon className="h-6 w-6 text-muted-foreground mb-1" /><span className="text-xs text-muted-foreground">点击上传首帧</span></>
                                            )}
                                        </div>
                                    </div>
                                    {/* End Frame */}
                                    <div className="space-y-2">
                                        <Label>尾帧 <span className="text-xs text-muted-foreground">(可选)</span></Label>
                                        <div className="h-32 border-2 border-dashed rounded-md flex flex-col items-center justify-center cursor-pointer relative bg-background" onClick={() => !endImagePreview && endInputRef.current?.click()}>
                                            <input type="file" ref={endInputRef} className="hidden" accept="image/*" onChange={(e) => handleUpload(e, 'end')} />
                                            {endImagePreview ? (
                                                <>
                                                    <img src={endImagePreview} className="h-full w-full object-cover rounded-md opacity-90" />
                                                    <Button variant="destructive" size="icon" className="absolute top-1 right-1 h-6 w-6" onClick={(e) => { e.stopPropagation(); clearImage('end'); }}><X className="h-3 w-3" /></Button>
                                                </>
                                            ) : (
                                                <><ImageIcon className="h-6 w-6 text-muted-foreground mb-1" /><span className="text-xs text-muted-foreground">点击上传尾帧</span></>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </TabsContent>
                        </div>
                    </Tabs>
                )}

                {/* --- IMAGE MODE --- */}
                {mediaType === 'image' && (
                    <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                        <TabsList className="grid w-full grid-cols-2">
                            <TabsTrigger value="t2i">文生图</TabsTrigger>
                            <TabsTrigger value="i2i">图生图</TabsTrigger>
                        </TabsList>
                        
                        <div className="mt-4 space-y-4">
                            <div className="space-y-2">
                                <Label>提示词</Label>
                                <Input value={editablePrompt} onChange={(e) => setEditablePrompt(e.target.value)} className="font-medium" />
                            </div>

                            <TabsContent value="i2i" className="space-y-4 animate-in fade-in">
                                <div className="space-y-2">
                                    <Label className="flex justify-between">
                                        <span>参考图 (最多 14 张) <span className="text-red-500">*</span></span>
                                        <span className="text-xs text-muted-foreground">{refImages.length}/14</span>
                                    </Label>
                                    
                                    <div className="grid grid-cols-4 gap-2">
                                        {/* Upload Button */}
                                        <div 
                                            className="aspect-square border-2 border-dashed rounded-md flex flex-col items-center justify-center cursor-pointer hover:bg-muted/50 transition-colors bg-background"
                                            onClick={() => refInputRef.current?.click()}
                                        >
                                            <input 
                                                type="file" 
                                                ref={refInputRef} 
                                                className="hidden" 
                                                accept="image/*" 
                                                multiple
                                                onChange={(e) => handleUpload(e, 'ref')}
                                            />
                                            <Upload className="h-5 w-5 text-muted-foreground mb-1" />
                                            <span className="text-[10px] text-muted-foreground">添加图片</span>
                                        </div>

                                        {/* Image Previews */}
                                        {refImages.map((img, idx) => (
                                            <div key={idx} className="aspect-square relative rounded-md overflow-hidden border group">
                                                <img src={img.url || img} alt={`Ref ${idx}`} className="w-full h-full object-cover" />
                                                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                                    <Button 
                                                        variant="destructive" 
                                                        size="icon" 
                                                        className="h-6 w-6 rounded-full"
                                                        onClick={() => clearImage('ref', idx)}
                                                    >
                                                        <X className="h-3 w-3" />
                                                    </Button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                    
                                    {refImages.length === 0 && character?.reference_images?.length > 0 && (
                                        <div className="text-xs text-orange-600 bg-orange-50 p-2 rounded flex items-center gap-2">
                                            <Check className="h-3 w-3" />
                                            检测到资产包：若不上传，将自动使用资产包中的 {Math.min(character.reference_images.length, 14)} 张图片作为参考。
                                        </div>
                                    )}
                                </div>
                            </TabsContent>
                        </div>
                    </Tabs>
                )}

                {/* --- ACTION & STATUS --- */}
                {!videoUrl && !imageUrl && (
                    <div className="flex gap-2 mt-4">
                        <Button 
                            onClick={handleSubmit} 
                            disabled={status === "submitting" || status === "queued" || status === "processing"} 
                            className="flex-1 bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-md"
                        >
                            {status === "submitting" ? (
                                <><Upload className="mr-2 h-4 w-4 animate-bounce" /> 提交中 ({elapsedTime}s)...</>
                            ) : status === "queued" || status === "processing" ? (
                                <><RefreshCw className="mr-2 h-4 w-4 animate-spin" /> {status === "queued" ? "排队中" : "生成中"} ({elapsedTime}s)...</>
                            ) : (
                                <><Film className="mr-2 h-4 w-4" /> 立即生成 {mediaType === 'video' ? '视频' : '图片'}</>
                            )}
                        </Button>

                        {(status === "submitting" || status === "queued" || status === "processing") && (
                            <Button 
                                variant="destructive" 
                                onClick={handleCancel}
                                className="w-24"
                            >
                                <X className="mr-1 h-4 w-4" /> 取消
                            </Button>
                        )}
                    </div>
                )}

                {(status === "submitting" || status === "queued" || status === "processing") && (
                    <div className="space-y-1 mt-2">
                        <div className="flex justify-between text-xs text-muted-foreground mb-1">
                            <span>{getStatusMessage()}</span>
                            <span>{elapsedTime}s</span>
                        </div>
                        <Progress value={progress} className="h-2" />
                    </div>
                )}

                {/* --- RESULT DISPLAY --- */}
                {(videoUrl || imageUrl) && (
                    <div className="space-y-2 animate-in fade-in slide-in-from-top-4 mt-4">
                        <div className="relative rounded-lg overflow-hidden border bg-black shadow-xl group flex justify-center bg-slate-900">
                            {videoUrl ? (
                                <video src={videoUrl} controls className="w-full aspect-video" autoPlay loop />
                            ) : (
                                <img src={imageUrl} alt="Generated" className="max-h-[400px] object-contain" />
                            )}
                        </div>
                        <div className="flex justify-between items-center p-2 bg-green-50 border border-green-100 rounded">
                            <span className="text-sm text-green-700 flex items-center gap-2 font-medium">
                                <Check className="h-4 w-4" /> 生成成功
                            </span>
                            <div className="flex gap-2">
                                <Button variant="outline" size="sm" onClick={() => { setVideoUrl(null); setImageUrl(null); setStatus("idle"); }}>
                                    重置
                                </Button>
                                
                                {mediaType === 'image' && (
                                    <Button variant="secondary" size="sm" onClick={handleAddToAssets}>
                                        <UserPlus className="h-4 w-4 mr-1" /> 设为资产
                                    </Button>
                                )}

                                <Button size="sm" onClick={handleSaveToProject}>
                                    <Download className="h-4 w-4 mr-1" /> 保存到项目
                                </Button>
                            </div>
                        </div>
                    </div>
                )}

                {status === "failed" && (
                    <div className="p-3 bg-red-50 border border-red-200 rounded text-red-600 text-sm flex items-center gap-2 mt-4">
                        <X className="h-4 w-4" /> 生成失败: {errorMsg}
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
