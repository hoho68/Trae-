import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { RefreshCw, Check, X, Edit3 } from "lucide-react";

export function AnalysisEditor({ analysisData, onApply, onRetry, isRetrying, type = "Video" }) {
    // Local state for editing the analysis result before applying
    const [editedConfig, setEditedConfig] = useState(null);

    useEffect(() => {
        if (analysisData) {
            setEditedConfig({
                camera: analysisData.camera || "static shot",
                lighting: analysisData.lighting || "natural",
                atmosphere: analysisData.atmosphere || [],
                physics: analysisData.physics || false,
                speed: analysisData.speed || "normal",
                description: analysisData.description || ""
            });
        }
    }, [analysisData]);

    if (!editedConfig) return null;

    const handleAtmosphereToggle = (tag) => {
        const current = editedConfig.atmosphere;
        const newAtmosphere = current.includes(tag)
            ? current.filter(t => t !== tag)
            : [...current, tag];
        setEditedConfig({ ...editedConfig, atmosphere: newAtmosphere });
    };

    const commonAtmosphereTags = [
        "Cyberpunk", "Wuxia", "Noir", "Ghibli", "Cinematic", "8k", "Volumetric Fog", "Neon", "Mystery", "Tension"
    ];

    return (
        <Card className="border-l-4 border-l-blue-500 shadow-sm mt-4 bg-slate-50/50">
            <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center justify-between">
                    <span className="flex items-center gap-2">
                        <Edit3 className="h-4 w-4 text-blue-600" />
                        {type === "Video" ? "视频" : "图片"}分析报告
                    </span>
                    <Button variant="ghost" size="sm" onClick={onRetry} disabled={isRetrying} className="h-8">
                        <RefreshCw className={`h-3 w-3 mr-1 ${isRetrying ? 'animate-spin' : ''}`} />
                        {isRetrying ? "重试中..." : "重新生成"}
                    </Button>
                </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 py-2">
                <div className="text-xs text-muted-foreground italic bg-white p-2 rounded border">
                    "{editedConfig.description}"
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                        <Label className="text-xs">S-镜头</Label>
                        <Select 
                            value={editedConfig.camera} 
                            onValueChange={(v) => setEditedConfig({...editedConfig, camera: v})}
                        >
                            <SelectTrigger className="h-8 text-xs">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="static shot">固定镜头</SelectItem>
                                <SelectItem value="dolly zoom">推拉变焦</SelectItem>
                                <SelectItem value="pan left">左摇</SelectItem>
                                <SelectItem value="tracking shot">跟拍</SelectItem>
                                <SelectItem value="low angle">低角度</SelectItem>
                                <SelectItem value="drone shot">航拍</SelectItem>
                                <SelectItem value="handheld">手持</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="space-y-1">
                        <Label className="text-xs">T-光影</Label>
                        <Select 
                            value={editedConfig.lighting} 
                            onValueChange={(v) => setEditedConfig({...editedConfig, lighting: v})}
                        >
                            <SelectTrigger className="h-8 text-xs">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="natural">自然光</SelectItem>
                                <SelectItem value="golden hour">黄金时刻</SelectItem>
                                <SelectItem value="blue hour">蓝调时刻</SelectItem>
                                <SelectItem value="cinematic">电影感</SelectItem>
                                <SelectItem value="studio">棚拍</SelectItem>
                                <SelectItem value="neon">霓虹</SelectItem>
                                <SelectItem value="rembrandt">伦勃朗光</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                     <div className="space-y-1">
                        <Label className="text-xs">E-速度</Label>
                        <Select 
                            value={editedConfig.speed} 
                            onValueChange={(v) => setEditedConfig({...editedConfig, speed: v})}
                        >
                            <SelectTrigger className="h-8 text-xs">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="slow motion">慢动作</SelectItem>
                                <SelectItem value="normal">正常</SelectItem>
                                <SelectItem value="hyperlapse">快节奏</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    
                    <div className="flex items-center justify-between border rounded px-2 py-1 bg-white">
                        <Label className="text-xs">P-物理</Label>
                        <Switch 
                            checked={editedConfig.physics}
                            onCheckedChange={(v) => setEditedConfig({...editedConfig, physics: v})}
                            className="scale-75"
                        />
                    </div>
                </div>

                <div className="space-y-2">
                    <Label className="text-xs">A-氛围</Label>
                    <div className="flex flex-wrap gap-1">
                        {commonAtmosphereTags.map(tag => (
                            <Badge
                                key={tag}
                                variant={editedConfig.atmosphere.includes(tag) ? "default" : "outline"}
                                className={`text-[10px] cursor-pointer px-2 py-0 h-5 ${editedConfig.atmosphere.includes(tag) ? 'bg-blue-600 hover:bg-blue-700' : ''}`}
                                onClick={() => handleAtmosphereToggle(tag)}
                            >
                                {tag}
                            </Badge>
                        ))}
                    </div>
                </div>
            </CardContent>
            <CardFooter className="pt-0 pb-3 justify-end">
                <Button size="sm" onClick={() => onApply(editedConfig)} className="bg-blue-600 hover:bg-blue-700 text-xs h-8">
                    <Check className="h-3 w-3 mr-1" />
                    应用配置
                </Button>
            </CardFooter>
        </Card>
    );
}