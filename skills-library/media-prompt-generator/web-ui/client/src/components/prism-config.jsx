import React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Film, User, CheckCircle2, Info } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

export function PrismConfig({ config, onChange, character }) {
  // config structure: { lighting: string, speed: string, physics: boolean, camera: string, atmosphere: [] }

  const handleAtmosphereToggle = (tagKey) => {
    const current = config.atmosphere || [];
    const newAtmosphere = current.includes(tagKey)
      ? current.filter(t => t !== tagKey)
      : [...current, tagKey];
    onChange('atmosphere', newAtmosphere);
  };

  const atmosphereOptions = [
    { key: "Cyberpunk", label: "赛博朋克", desc: "高科技低生活，霓虹灯与雨夜" },
    { key: "Wuxia", label: "武侠古风", desc: "中国传统武侠风格，飘逸、写意" },
    { key: "Noir", label: "黑色电影", desc: "高对比度，阴郁，悬疑感" },
    { key: "Ghibli", label: "吉卜力风格", desc: "宫崎骏风格，清新自然，手绘感" },
    { key: "Cinematic", label: "电影感", desc: "宽画幅，高质量光影" },
    { key: "8k", label: "8K超高清", desc: "极致细节" },
    { key: "Volumetric Fog", label: "体积雾", desc: "增强空间深度与光束感" },
    { key: "Neon", label: "霓虹", desc: "鲜艳的色彩与发光体" },
    { key: "Mystery", label: "神秘", desc: "未知与探索的氛围" },
    { key: "Tension", label: "紧张", desc: "紧迫感与压迫力" },
    { key: "Futuristic", label: "未来主义", desc: "高科技，极简线条，金属质感" },
    { key: "Retro", label: "复古", desc: "怀旧感，胶片颗粒，暖色调" }
  ];

  const cameraOptions = [
    { value: "static shot", label: "固定镜头", desc: "镜头不动，强调构图与人物状态" },
    { value: "dolly zoom", label: "推拉变焦", desc: "背景缩放主体不变，制造眩晕与心理冲击" },
    { value: "pan left", label: "左摇", desc: "镜头向左水平扫视，展示环境" },
    { value: "tracking shot", label: "跟拍", desc: "镜头跟随主体移动，保持距离" },
    { value: "low angle", label: "低角度", desc: "仰视拍摄，体现人物高大或压迫感" },
    { value: "drone shot", label: "航拍", desc: "上帝视角，展示宏大场景" },
    { value: "handheld", label: "手持", desc: "轻微晃动，增加真实感与临场感" }
  ];

  const lightingOptions = [
    { value: "natural", label: "自然光", desc: "模拟真实环境光线" },
    { value: "golden hour", label: "黄金时刻", desc: "日出日落时的暖色柔光" },
    { value: "blue hour", label: "蓝调时刻", desc: "日落后天黑前的冷色调" },
    { value: "cinematic", label: "电影感", desc: "戏剧性布光，层次丰富" },
    { value: "studio", label: "棚拍", desc: "专业摄影棚布光，干净清晰" },
    { value: "neon", label: "霓虹", desc: "赛博朋克风格的高饱和人造光" },
    { value: "rembrandt", label: "伦勃朗光", desc: "经典三角光，立体感强" }
  ];

  return (
    <Card className="h-full border-l-4 border-l-primary shadow-md">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Film className="h-5 w-5 text-primary" />
          六棱镜配置
        </CardTitle>
        <CardDescription>
          全方位定制您的镜头语言
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="C" className="w-full">
          <TabsList className="grid w-full grid-cols-6">
            <TabsTrigger value="C">C-角色</TabsTrigger>
            <TabsTrigger value="S">S-镜头</TabsTrigger>
            <TabsTrigger value="P">P-物理</TabsTrigger>
            <TabsTrigger value="T">T-光影</TabsTrigger>
            <TabsTrigger value="E">E-剪辑</TabsTrigger>
            <TabsTrigger value="A">A-氛围</TabsTrigger>
          </TabsList>

          {/* C: Character */}
          <TabsContent value="C" className="space-y-4 pt-4">
            <div className="rounded-md bg-muted p-4">
              <h4 className="flex items-center gap-2 font-semibold text-primary">
                <User className="h-4 w-4" />
                当前角色: {character?.name || "无"}
              </h4>
              <div className="mt-2 text-sm text-muted-foreground">
                {character?.description}
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {character?.anchors && Object.entries(character.anchors).map(([key, val]) => (
                  <Badge key={key} variant="secondary" className="text-xs">
                    {key}: {val}
                  </Badge>
                ))}
              </div>
            </div>
            <div className="text-xs text-muted-foreground">
              * 角色定义在项目设置中管理。
            </div>
          </TabsContent>

          {/* S: Shot & Camera */}
          <TabsContent value="S" className="space-y-4 pt-4">
            <div className="space-y-2">
              <Label>运镜方式</Label>
              <Select value={config.camera} onValueChange={(v) => onChange('camera', v)}>
                <SelectTrigger>
                  <SelectValue placeholder="选择运镜方式..." />
                </SelectTrigger>
                <SelectContent>
                  {cameraOptions.map(opt => (
                    <SelectItem key={opt.value} value={opt.value}>
                      <div className="flex flex-col items-start text-left">
                        <span>{opt.label}</span>
                        <span className="text-xs text-muted-foreground">{opt.desc}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </TabsContent>

          {/* P: Physics */}
          <TabsContent value="P" className="space-y-4 pt-4">
             <div className="flex items-center justify-between rounded-lg border p-4">
              <div className="space-y-0.5">
                <Label className="text-base">物理模拟</Label>
                <div className="text-sm text-muted-foreground">
                  启用真实的毛发、布料或流体模拟。
                </div>
              </div>
              <Switch
                checked={config.physics}
                onCheckedChange={(v) => onChange('physics', v)}
              />
            </div>
            {config.physics && (
                 <div className="animate-in fade-in slide-in-from-top-2">
                    <Badge variant="outline" className="border-green-500 text-green-500">
                        <CheckCircle2 className="mr-1 h-3 w-3" /> 已激活：流体/布料/毛发模拟
                    </Badge>
                 </div>
            )}
          </TabsContent>

           {/* T: Timeline/Lighting */}
           <TabsContent value="T" className="space-y-4 pt-4">
            <div className="space-y-2">
              <Label>光影条件</Label>
               <Select value={config.lighting} onValueChange={(v) => onChange('lighting', v)}>
                <SelectTrigger>
                  <SelectValue placeholder="选择光影..." />
                </SelectTrigger>
                <SelectContent>
                  {lightingOptions.map(opt => (
                    <SelectItem key={opt.value} value={opt.value}>
                       <div className="flex flex-col items-start text-left">
                        <span>{opt.label}</span>
                        <span className="text-xs text-muted-foreground">{opt.desc}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </TabsContent>

          {/* E: Editing/Speed */}
          <TabsContent value="E" className="space-y-4 pt-4">
             <div className="space-y-4">
                <div className="flex justify-between">
                    <Label>剪辑节奏</Label>
                    <span className="text-sm text-muted-foreground capitalize">{config.speed}</span>
                </div>
                <Slider
                    defaultValue={[50]}
                    max={100}
                    step={25}
                    onValueChange={(vals) => {
                        const val = vals[0];
                        let speed = "normal";
                        if (val <= 25) speed = "slow motion";
                        if (val >= 75) speed = "hyperlapse";
                        onChange('speed', speed);
                    }}
                />
                <div className="flex justify-between text-xs text-muted-foreground">
                    <span>慢动作</span>
                    <span>正常</span>
                    <span>快节奏</span>
                </div>
             </div>
          </TabsContent>

          {/* A: Atmosphere */}
          <TabsContent value="A" className="space-y-4 pt-4">
             <Label>氛围标签</Label>
             <div className="flex flex-wrap gap-2">
               <TooltipProvider>
                {atmosphereOptions.map(opt => (
                    <Tooltip key={opt.key}>
                      <TooltipTrigger asChild>
                        <Badge
                            variant={config.atmosphere?.includes(opt.key) ? "default" : "outline"}
                            className="cursor-pointer hover:opacity-80 px-3 py-1"
                            onClick={() => handleAtmosphereToggle(opt.key)}
                        >
                            {opt.label}
                        </Badge>
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>{opt.desc}</p>
                      </TooltipContent>
                    </Tooltip>
                ))}
               </TooltipProvider>
             </div>
          </TabsContent>

        </Tabs>
      </CardContent>
    </Card>
  );
}
