import React, { useState, useRef, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Upload, RefreshCw, Check, User, Sparkles, X, Cloud } from "lucide-react";
import { useToast } from '@/components/ui/use-toast';
import { apiClient } from '@/lib/api';
import { cn } from '@/lib/utils';

export function CharacterAssets({ character, onUpdate }) {
    const { toast } = useToast();
    const [analyzing, setAnalyzing] = useState(false);
    const [uploadedImages, setUploadedImages] = useState([]);
    const [extractedFeatures, setExtractedFeatures] = useState("");
    const fileInputRef = useRef(null);

    // Initialize state from props
    useEffect(() => {
        if (character) {
            setUploadedImages(character.reference_images || []);
            setExtractedFeatures(character.description || "");
        }
    }, [character]);

    // Helper to trigger update
    const triggerUpdate = (newImages, newDesc) => {
        const updatedCharacter = {
            ...character,
            reference_images: newImages,
            description: newDesc
        };
        onUpdate(updatedCharacter);
    };

    // Handle Image Upload - Auto Update
    const handleUpload = (e) => {
        const files = Array.from(e.target.files);
        if (files.length === 0) return;

        const newImages = [];
        let processedCount = 0;

        files.forEach(file => {
            const reader = new FileReader();
            reader.onloadend = () => {
                newImages.push(reader.result);
                processedCount++;
                if (processedCount === files.length) {
                    const finalImages = [...uploadedImages, ...newImages];
                    setUploadedImages(finalImages);
                    triggerUpdate(finalImages, extractedFeatures);
                    toast({ title: "资产已更新", description: "新图片已自动保存。" });
                    
                    // Auto analyze if description is empty
                    if (!extractedFeatures) {
                        analyzeAssets(finalImages);
                    }
                }
            };
            reader.readAsDataURL(file);
        });
        // Reset input
        e.target.value = ''; 
    };

    // Handle Image Removal - Auto Update
    const removeImage = (indexToRemove) => {
        const newImages = uploadedImages.filter((_, idx) => idx !== indexToRemove);
        setUploadedImages(newImages);
        triggerUpdate(newImages, extractedFeatures);
        toast({ title: "资产已更新", description: "图片已移除并自动保存。" });
    };

    // Analyze Images to Extract Features
    const analyzeAssets = async (currentImages = uploadedImages) => {
        if (currentImages.length === 0) return;
        
        setAnalyzing(true);
        try {
            const mainImage = currentImages[0];
            const data = await apiClient.post('/analyze-image', { imageBase64: mainImage });
            
            if (data.success && data.analysis) {
                const desc = data.analysis.data?.description || data.analysis.summary;
                setExtractedFeatures(desc);
                triggerUpdate(currentImages, desc); // Auto save analysis result
                toast({ title: "特征提取成功", description: "AI 分析结果已自动保存。" });
            } else {
                throw new Error(data.error || "分析失败");
            }
        } catch (err) {
            toast({ variant: "destructive", title: "提取失败", description: err.message });
        } finally {
            setAnalyzing(false);
        }
    };

    // Handle Text Change - Auto Save on Blur
    const handleTextBlur = () => {
        if (extractedFeatures !== character?.description) {
            triggerUpdate(uploadedImages, extractedFeatures);
            toast({ title: "描述已同步", description: "手动修改已自动保存。" });
        }
    };

    return (
        <Card className="border-l-4 border-l-orange-500 shadow-sm bg-orange-50/30">
            <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <User className="h-4 w-4 text-orange-600" />
                        人物资产包
                    </div>
                    <div className="text-[10px] font-normal text-orange-600/80 flex items-center gap-1">
                        <Cloud className="h-3 w-3" />
                        自动同步中
                    </div>
                </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
                <div className="grid grid-cols-3 gap-2">
                    {/* Upload Button */}
                    <div 
                        className="aspect-square border-2 border-dashed border-orange-200 rounded-md flex flex-col items-center justify-center cursor-pointer hover:bg-orange-100/50 transition-colors bg-white/50"
                        onClick={() => fileInputRef.current?.click()}
                    >
                        <input 
                            type="file" 
                            ref={fileInputRef} 
                            className="hidden" 
                            accept="image/*" 
                            multiple
                            onChange={handleUpload}
                        />
                        <Upload className="h-6 w-6 text-orange-400 mb-1" />
                        <span className="text-[10px] text-orange-600 font-medium">上传参考图</span>
                    </div>

                    {/* Image Previews */}
                    {uploadedImages.map((img, idx) => (
                        <div key={idx} className="aspect-square relative rounded-md overflow-hidden border group">
                            <img src={img} alt={`Asset ${idx}`} className="w-full h-full object-cover" />
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                <Button 
                                    variant="destructive" 
                                    size="icon" 
                                    className="h-6 w-6 rounded-full"
                                    onClick={() => removeImage(idx)}
                                >
                                    <X className="h-3 w-3" />
                                </Button>
                            </div>
                        </div>
                    ))}
                </div>

                {/* Analysis Action */}
                {uploadedImages.length > 0 && (
                    <Button 
                        variant="secondary" 
                        size="sm" 
                        onClick={() => analyzeAssets()} 
                        disabled={analyzing}
                        className="w-full bg-orange-100 text-orange-700 hover:bg-orange-200 text-xs h-8"
                    >
                        {analyzing ? <RefreshCw className="h-3 w-3 animate-spin mr-2" /> : <Sparkles className="h-3 w-3 mr-2" />}
                        {extractedFeatures ? "重新提取特征" : "AI 提取外貌特征"}
                    </Button>
                )}

                {/* Extracted Features Editor */}
                <div className="space-y-1.5 animate-in fade-in">
                    <Label className="text-xs text-orange-800 flex justify-between">
                        一致性描述
                        {extractedFeatures && <span className="text-[10px] text-green-600 flex items-center"><Check className="h-3 w-3 mr-0.5" />已锁定</span>}
                    </Label>
                    <Textarea 
                        value={extractedFeatures} 
                        onChange={(e) => setExtractedFeatures(e.target.value)}
                        onBlur={handleTextBlur}
                        placeholder="上传图片后自动生成，或手动输入人物特征..."
                        className="text-xs min-h-[80px] bg-white resize-none focus-visible:ring-orange-500"
                    />
                </div>
            </CardContent>
        </Card>
    );
}
