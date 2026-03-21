# 多重配色方案（Color Themes）— 21 套

## Context

当前所有 12 个 generator 共用一套配色（COLORS_LIGHT/COLORS_DARK），来源是 Mantine/Open Color 的中饱和度色板。每张图看起来都差不多 — 蓝绿橙紫，辨识度低，跟"图表工具默认配色"的感觉一模一样。

用户偏好 Soft Minimal（柔和极简），但当前色板饱和度偏高。pipeline 场景下 feishu-writer 生成的图全是同一个视觉风格，缺乏区分度。

**目标**：config 里加一个 `"colorTheme"` 字段，切换整套配色。不改任何 generator 代码，只改底层色板。

## 现有架构

```
lib/elements.js
├── COLORS_LIGHT = { blue: {stroke,bg,bgLight,text}, green: {...}, ... }  (11 keys)
├── COLORS_DARK = { ... }
├── getColor(name) → 根据 isDark() 选 LIGHT/DARK → 返回 {stroke,bg,bgLight,text}
├── setTheme('light'|'dark') → 控制 light/dark 模式
│
所有 generator 调用 getColor('blue') / getColor(node.color) 获取颜色
```

**关键洞察**：getColor() 是唯一出口。只要在 getColor 之前换掉色板，所有 generator 零改动。

## 架构

```
config.colorTheme = "pastel"
       ↓
elements.js setColorTheme("pastel")   ← 新增 API
       ↓
PALETTES["pastel"] 替换为当前活跃色板
       ↓
getColor("blue") → 返回 pastel 版的 blue
       ↓
所有 generator 零改动，自动用新配色
```

**色板文件拆分**：21 套色板数据量大（~800 行），从 elements.js 拆出到 `lib/palettes.js`，elements.js 只 require 和调度。

## 色板结构（与现有格式完全一致）

每套色板 = 一个对象，11 个 key：

```js
{
  blue:    { stroke, bg, bgLight, text },
  green:   { stroke, bg, bgLight, text },
  orange:  { stroke, bg, bgLight, text },
  purple:  { stroke, bg, bgLight, text },
  teal:    { stroke, bg, bgLight, text },
  red:     { stroke, bg, bgLight, text },
  yellow:  { stroke, bg, bgLight, text },
  gray:    { stroke, bg, bgLight, text },
  done:    { stroke, bg, bgLight, text },   // 语义色：已完成
  active:  { stroke, bg, bgLight, text },   // 语义色：进行中
  pending: { stroke, bg, bgLight, text },   // 语义色：待处理
}
```

key 名不变。generator 代码里写 `getColor('blue')` 在 pastel 主题下拿到的是 pastel 版 blue。
语义色 (done/active/pending) 在每套色板中从基础色派生（done→gray, active→green, pending→orange），不需要独立设计。

## 21 套色板总览

### 分类

| 分类 | 主题 | 风格 | 适合场景 |
|------|------|------|---------|
| **柔和** | `pastel` | 低饱和柔和 | 会议纪要/内部文档 |
| | `notion` | Notion 原生 | 文档/笔记 |
| | `flexoki` | 墨水暖调 | 散文/长文阅读 |
| | `rose-pine` | Soho 柔粉 | 文档/创意 |
| **自然** | `earth` | 暖大地色 | 品牌/高端 |
| | `gruvbox` | 复古暖黄 | 技术文档/怀旧 |
| | `everforest` | 森林绿 | 笔记/自然感 |
| | `kanagawa` | 日式水墨 | 艺术/东方美学 |
| **冷调** | `ocean` | 冷蓝专业 | 技术架构图 |
| | `nord` | 北极冰雪 | 极简/专业 |
| | `solarized` | 科学精确 | 技术/学术 |
| | `tokyo-night` | 霓虹城市 | 技术/炫酷 |
| **鲜明** | `vivid` | 高饱和大胆 | 演示/PPT |
| | `dracula` | 暗夜鲜亮 | 技术演示 |
| | `catppuccin` | 甜蜜柔彩 | 通用/现代 |
| | `one-dark` | Atom 经典 | 技术/代码 |
| **数据可视化** | `d3` | D3 Category10 | 数据图表 |
| | `tableau` | Tableau 10 | 商业数据可视化 |
| | `okabe-ito` | 色盲安全 | 科学/无障碍 |
| | `tol-bright` | Paul Tol 亮色 | 学术/无障碍 |
| **默认** | `default` | 当前 Mantine | 通用 |

### 完整色板 Hex（Light 模式，21 套）

> 约定：stroke = 线条/文字主色，bg = 填充底色（~85% 白混合），bgLight = 更浅底色（~93% 白），text = 通常等于 stroke

---

#### 1. `default`（当前配色，不变）

| key | stroke | bg | bgLight | text |
|-----|--------|----|---------|------|
| blue | #1971c2 | #d0ebff | #e8f2fc | #1971c2 |
| green | #2f9e44 | #d8f5a2 | #e0f5e4 | #2f9e44 |
| orange | #e8590c | #ffe8cc | #fef0e0 | #e8590c |
| purple | #6741d9 | #e5dbff | #f0e8ff | #6741d9 |
| teal | #1098ad | #c3fae8 | #e0f8f5 | #1098ad |
| red | #e03131 | #ffc9c9 | #fee8e8 | #e03131 |
| yellow | #e67700 | #fff3bf | #fff8dd | #e67700 |
| gray | #868e96 | #e9ecef | #f2f2f2 | #868e96 |

---

#### 2. `pastel` — Whimsical/低饱和

| key | stroke | bg | bgLight | text |
|-----|--------|----|---------|------|
| blue | #5B8DEF | #EBF1FF | #F5F8FF | #5B8DEF |
| green | #6BC98C | #E8F8EE | #F3FCF6 | #6BC98C |
| orange | #F0A05A | #FFF3E6 | #FFF9F2 | #D08840 |
| purple | #9B8FD0 | #F0EDFF | #F7F5FF | #9B8FD0 |
| teal | #5CB8B2 | #E5F7F5 | #F0FBFA | #5CB8B2 |
| red | #E87C7C | #FDEDED | #FEF5F5 | #D06060 |
| yellow | #D4A843 | #FFF8E6 | #FFFCF2 | #C09530 |
| gray | #A0A4A8 | #F0F1F2 | #F7F7F8 | #A0A4A8 |

---

#### 3. `notion` — Notion 原生 UI

| key | stroke | bg | bgLight | text |
|-----|--------|----|---------|------|
| blue | #487CA5 | #E9F3F7 | #F3F8FB | #487CA5 |
| green | #548164 | #EEF3ED | #F5F9F5 | #548164 |
| orange | #CC782F | #F8ECDF | #FBF4ED | #CC782F |
| purple | #8A67AB | #F6F3F8 | #FAF8FC | #8A67AB |
| teal | #487CA5 | #E9F3F7 | #F3F8FB | #487CA5 |
| red | #C4554D | #FAECEC | #FCF4F4 | #C4554D |
| yellow | #C29343 | #FAF3DD | #FCF8EC | #C29343 |
| gray | #787774 | #F1F1EF | #F7F7F6 | #787774 |

---

#### 4. `flexoki` — 墨水暖调 (Steph Ango)

| key | stroke | bg | bgLight | text |
|-----|--------|----|---------|------|
| blue | #4385BE | #DFE9F2 | #EFF4F8 | #205EA6 |
| green | #879A39 | #EDF0E0 | #F5F7EE | #66800B |
| orange | #DA702C | #F8EADD | #FBF3ED | #BC5215 |
| purple | #8B7EC8 | #EDEAF5 | #F5F3FA | #5E409D |
| teal | #3AA99F | #E0F2F0 | #EFF8F7 | #24837B |
| red | #D14D41 | #F6E2E0 | #FAF0EF | #AF3029 |
| yellow | #D0A215 | #F5EEDA | #FAF6EC | #AD8301 |
| gray | #878580 | #EEEDEB | #F5F5F4 | #6F6E69 |

---

#### 5. `rose-pine` — Rosé Pine Dawn (Soho 柔粉)

| key | stroke | bg | bgLight | text |
|-----|--------|----|---------|------|
| blue | #286983 | #E0EDF1 | #EFF5F8 | #286983 |
| green | #56949F | #E4F0F2 | #F0F7F8 | #56949F |
| orange | #EA9D34 | #F8F0DF | #FBF7EE | #D08520 |
| purple | #907AA9 | #F0ECF4 | #F6F3F9 | #907AA9 |
| teal | #56949F | #E4F0F2 | #F0F7F8 | #56949F |
| red | #B4637A | #F4E7EC | #F9F2F5 | #B4637A |
| yellow | #EA9D34 | #F8F0DF | #FBF7EE | #D08520 |
| gray | #9893A5 | #F0EFF2 | #F6F5F7 | #797593 |

---

#### 6. `earth` — 大地暖调

| key | stroke | bg | bgLight | text |
|-----|--------|----|---------|------|
| blue | #6E8FA5 | #E0EBF0 | #EFF4F7 | #6E8FA5 |
| green | #7D9A6F | #E4EDDF | #F1F5EE | #7D9A6F |
| orange | #C08552 | #F0DFD0 | #F8EFE7 | #A06838 |
| purple | #9A7B8F | #F0E8ED | #F7F2F5 | #9A7B8F |
| teal | #6A9A8A | #E2EDE9 | #F0F6F3 | #6A9A8A |
| red | #B56B5A | #F2E2DE | #F8F0ED | #A05040 |
| yellow | #B89B4A | #F2EBD5 | #F8F5EA | #A08030 |
| gray | #8A8578 | #EDEBE6 | #F5F4F1 | #8A8578 |

---

#### 7. `gruvbox` — 复古暖黄

| key | stroke | bg | bgLight | text |
|-----|--------|----|---------|------|
| blue | #458588 | #DCE8E9 | #EDF3F3 | #076678 |
| green | #98971A | #EFEEDE | #F6F5ED | #79740E |
| orange | #D65D0E | #F6E3D4 | #FAF0E9 | #AF3A03 |
| purple | #B16286 | #F0E4EB | #F7F0F4 | #8F3F71 |
| teal | #689D6A | #E5EDE5 | #F1F6F1 | #427B58 |
| red | #CC241D | #F5DADA | #FAECEC | #9D0006 |
| yellow | #D79921 | #F5ECD8 | #FAF5EB | #B57614 |
| gray | #928374 | #EDEBE7 | #F5F4F2 | #7C6F64 |

---

#### 8. `everforest` — 森林绿

| key | stroke | bg | bgLight | text |
|-----|--------|----|---------|------|
| blue | #0076D6 | #D6ECFA | #EBF5FC | #0076D6 |
| green | #66800B | #E6EDD4 | #F2F5E9 | #66800B |
| orange | #BC5215 | #F3E3D7 | #F9F0EA | #BC5215 |
| purple | #5E409D | #E5E0F2 | #F1EEF8 | #5E409D |
| teal | #4B8816 | #E2EDD7 | #F0F5EB | #4B8816 |
| red | #AF3029 | #F0DDD9 | #F7EDED | #AF3029 |
| yellow | #986801 | #EFEADB | #F6F4EC | #986801 |
| gray | #829181 | #E8ECE8 | #F3F5F3 | #6B7A6B |

---

#### 9. `kanagawa` — 日式水墨

| key | stroke | bg | bgLight | text |
|-----|--------|----|---------|------|
| blue | #7E9CD8 | #E5EBF6 | #F1F4FA | #7E9CD8 |
| green | #98BB6C | #EDF1E5 | #F5F8F1 | #76946A |
| orange | #FFA066 | #FFEDE0 | #FFF5EF | #DCA561 |
| purple | #957FB8 | #EDEBF4 | #F5F3F9 | #957FB8 |
| teal | #7AA89F | #E6F0ED | #F2F7F5 | #6A9589 |
| red | #E46876 | #F9E3E5 | #FCF0F1 | #C34043 |
| yellow | #E6C384 | #F7F0E1 | #FBF7F0 | #C0A36E |
| gray | #727169 | #E8E8E6 | #F3F3F2 | #727169 |

---

#### 10. `ocean` — 冷蓝专业 (Carbon Design)

| key | stroke | bg | bgLight | text |
|-----|--------|----|---------|------|
| blue | #0F62FE | #D0E2FF | #EDF5FF | #0F62FE |
| green | #198038 | #DEFBE6 | #F0FFF4 | #198038 |
| orange | #EB6200 | #FFE0CC | #FFF0E6 | #BA4E00 |
| purple | #8A3FFC | #E8DAFF | #F4EDFF | #6929C4 |
| teal | #005D5D | #D9FBFB | #ECF9F9 | #005D5D |
| red | #DA1E28 | #FFD7D9 | #FFEBEB | #A2191F |
| yellow | #B28600 | #FFF1CC | #FFF8E6 | #8E6A00 |
| gray | #697077 | #E4E7EB | #F1F3F5 | #4D5358 |

---

#### 11. `nord` — 北极冰雪

| key | stroke | bg | bgLight | text |
|-----|--------|----|---------|------|
| blue | #5E81AC | #E1E8F0 | #EFF2F7 | #5E81AC |
| green | #A3BE8C | #ECF1E8 | #F5F8F3 | #7A9A5E |
| orange | #D08770 | #F3E6E0 | #F9F2EE | #B86B55 |
| purple | #B48EAD | #F0E9EE | #F7F3F6 | #9E72A0 |
| teal | #8FBCBB | #E8F2F2 | #F3F8F8 | #6A9E9D |
| red | #BF616A | #F1E1E3 | #F8F0F1 | #A04850 |
| yellow | #EBCB8B | #F7F0DF | #FBF7EE | #C4A05A |
| gray | #4C566A | #E0E3E8 | #EFF1F4 | #4C566A |

---

#### 12. `solarized` — 科学精确 (Ethan Schoonover)

| key | stroke | bg | bgLight | text |
|-----|--------|----|---------|------|
| blue | #268BD2 | #D8EBF6 | #ECF5FA | #268BD2 |
| green | #859900 | #EAEDCC | #F4F5E5 | #6D7D00 |
| orange | #CB4B16 | #F4DFD7 | #F9EEE9 | #B03E10 |
| purple | #6C71C4 | #E3E4F3 | #F0F0F9 | #6C71C4 |
| teal | #2AA198 | #D9F0EE | #ECF7F6 | #2AA198 |
| red | #DC322F | #F7DADA | #FAECEC | #C02A27 |
| yellow | #B58900 | #F0E7CC | #F7F3E5 | #9A7400 |
| gray | #657B83 | #E3E7E8 | #F0F2F3 | #586E75 |

---

#### 13. `tokyo-night` — 霓虹城市

| key | stroke | bg | bgLight | text |
|-----|--------|----|---------|------|
| blue | #7AA2F7 | #E5ECFd | #F1F5FE | #7AA2F7 |
| green | #9ECE6A | #EEF3E3 | #F6F9F0 | #73A840 |
| orange | #FF9E64 | #FFECDF | #FFF5EF | #E07A3A |
| purple | #BB9AF7 | #F0EAFD | #F7F4FE | #9D7CD8 |
| teal | #1ABC9C | #D7F3ED | #EBF9F5 | #1ABC9C |
| red | #F7768E | #FDE5EA | #FEF1F4 | #DB4B4B |
| yellow | #E0AF68 | #F7EFE0 | #FBF7F0 | #C4903A |
| gray | #565F89 | #E1E3EA | #F0F1F4 | #565F89 |

---

#### 14. `vivid` — 高饱和大胆 (Tableau 10)

| key | stroke | bg | bgLight | text |
|-----|--------|----|---------|------|
| blue | #4E79A7 | #DDE5EE | #EDF1F6 | #4E79A7 |
| green | #59A14F | #DFEDDd | #EFF5ED | #59A14F |
| orange | #F28E2C | #FDE9D5 | #FEF3EA | #D47520 |
| purple | #B07AA1 | #F0E6ED | #F7F2F5 | #9A5F8F |
| teal | #76B7B2 | #E6F1F0 | #F2F8F7 | #4A9490 |
| red | #E15759 | #F9DEDE | #FCEDED | #C84042 |
| yellow | #EDC948 | #FBF2D8 | #FDF8EB | #C4A530 |
| gray | #BAB0AC | #F0EDEC | #F7F5F4 | #9C928D |

---

#### 15. `dracula` — 暗夜鲜亮 (Alucard Light)

| key | stroke | bg | bgLight | text |
|-----|--------|----|---------|------|
| blue | #036A96 | #D6E8F0 | #EAF3F7 | #036A96 |
| green | #14710A | #D7EBD5 | #EBF5EA | #14710A |
| orange | #A34D14 | #EFDFD3 | #F7EFE8 | #8A3E0E |
| purple | #644AC9 | #E2DDEF | #F0EDF7 | #644AC9 |
| teal | #036A96 | #D6E8F0 | #EAF3F7 | #036A96 |
| red | #CB3A2A | #F3DCD8 | #F9EDEB | #A82E20 |
| yellow | #846E15 | #ECE9D7 | #F5F3EB | #6D5B0E |
| gray | #6C664B | #E6E5DE | #F2F2EE | #6C664B |

---

#### 16. `catppuccin` — Catppuccin Latte (甜蜜柔彩)

| key | stroke | bg | bgLight | text |
|-----|--------|----|---------|------|
| blue | #1E66F5 | #D6E2FD | #EAF0FE | #1E66F5 |
| green | #40A02B | #DCEFD8 | #EDF6EB | #40A02B |
| orange | #FE640B | #FFE2CC | #FFF0E5 | #D85000 |
| purple | #8839EF | #E6D8FD | #F2ECFE | #7030CC |
| teal | #179299 | #D6EEEF | #EAF6F7 | #179299 |
| red | #D20F39 | #F7D3DB | #FBE9ED | #B00A2E |
| yellow | #DF8E1D | #F8EBD6 | #FCF4EA | #C07A15 |
| gray | #7C7F93 | #E7E8EB | #F3F3F5 | #6C6F85 |

---

#### 17. `one-dark` — Atom 经典

| key | stroke | bg | bgLight | text |
|-----|--------|----|---------|------|
| blue | #61AFEF | #DFEEFb | #EFF6FD | #4090CF |
| green | #98C379 | #EDF2E7 | #F5F8F2 | #6D9A50 |
| orange | #D19A66 | #F4EBE0 | #F9F4EF | #B07840 |
| purple | #C678DD | #F1E6F6 | #F8F2FB | #A858C0 |
| teal | #56B6C2 | #DEF0F3 | #EEF7F8 | #3A96A2 |
| red | #E06C75 | #F9E3E5 | #FCF0F1 | #C04850 |
| yellow | #E5C07B | #F7F0E0 | #FBF7EF | #C09840 |
| gray | #5C6370 | #E1E3E5 | #EFF0F2 | #5C6370 |

---

#### 18. `d3` — D3 Category10

| key | stroke | bg | bgLight | text |
|-----|--------|----|---------|------|
| blue | #1F77B4 | #D6E8F4 | #EAF3F9 | #1F77B4 |
| green | #2CA02C | #D9EDD9 | #ECF5EC | #228B22 |
| orange | #FF7F0E | #FFE5CC | #FFF2E5 | #D86A00 |
| purple | #9467BD | #EBE3F2 | #F4F0F8 | #7B4FA0 |
| teal | #17BECF | #D6F2F6 | #EAF8FA | #0E9EAE |
| red | #D62728 | #F6D9D9 | #FAECEC | #B81E1E |
| yellow | #BCBD22 | #F2F2D8 | #F8F8EB | #9A9B18 |
| gray | #7F7F7F | #E6E6E6 | #F2F2F2 | #7F7F7F |

---

#### 19. `tableau` — Tableau 10 官方

| key | stroke | bg | bgLight | text |
|-----|--------|----|---------|------|
| blue | #4E79A7 | #DDE5EE | #EDF1F6 | #4E79A7 |
| green | #59A14F | #DFEDDd | #EFF5ED | #59A14F |
| orange | #F28E2B | #FDE9D5 | #FEF3EA | #D47520 |
| purple | #B07AA1 | #F0E6ED | #F7F2F5 | #9A5F8F |
| teal | #76B7B2 | #E6F1F0 | #F2F8F7 | #4A9490 |
| red | #E15759 | #F9DEDE | #FCEDED | #C84042 |
| yellow | #EDC948 | #FBF2D8 | #FDF8EB | #C4A530 |
| gray | #BAB0AC | #F0EDEC | #F7F5F4 | #9C928D |

---

#### 20. `okabe-ito` — 色盲安全 (Okabe & Ito)

| key | stroke | bg | bgLight | text |
|-----|--------|----|---------|------|
| blue | #0072B2 | #CCE5F2 | #E5F2F8 | #0072B2 |
| green | #009E73 | #CCF0E6 | #E5F7F2 | #009E73 |
| orange | #E69F00 | #F9ECCC | #FCF5E5 | #C48700 |
| purple | #CC79A7 | #F4E5EE | #F9F1F6 | #B05E8C |
| teal | #009E73 | #CCF0E6 | #E5F7F2 | #009E73 |
| red | #D55E00 | #F6DFCC | #FAEFE5 | #B84E00 |
| yellow | #F0E442 | #FBF6D8 | #FDFAEB | #C8B820 |
| gray | #999999 | #EBEBEB | #F5F5F5 | #999999 |

---

#### 21. `tol-bright` — Paul Tol 亮色 (色盲安全)

| key | stroke | bg | bgLight | text |
|-----|--------|----|---------|------|
| blue | #4477AA | #DDE3ED | #EDF0F6 | #4477AA |
| green | #228833 | #D8EDD9 | #EBF5EC | #1B6D28 |
| orange | #CCBB44 | #F2EFD8 | #F8F7EB | #AA9C30 |
| purple | #AA3377 | #EEDAE5 | #F6ECF1 | #8E2860 |
| teal | #66CCEE | #E0F4FA | #EFF9FC | #40A8C8 |
| red | #EE6677 | #FBE0E3 | #FDEEF0 | #D04858 |
| yellow | #CCBB44 | #F2EFD8 | #F8F7EB | #AA9C30 |
| gray | #BBBBBB | #F0F0F0 | #F7F7F7 | #999999 |

## 实现

### 文件改动

| 文件 | 改动 | 行数估计 |
|------|------|---------|
| `lib/palettes.js` | **新增** — 21 套色板数据 + `getPalette(name)` 导出 | ~850 行 |
| `lib/elements.js` | 引入 palettes.js，新增 `setColorTheme(name)` + `getColorTheme()`，改造 `getColor()` 读活跃色板 | ~20 行改动 |
| `lib/cli.js` | 读 config.colorTheme → `setColorTheme()` | ~3 行 |
| `src/mcp-server.mjs` | generate_diagram 前调 `setColorTheme()` | ~3 行 |
| `lib/validate.js` | suggestImprovements 提示 colorTheme 可用 + 验证 colorTheme 值合法 | ~10 行 |

**不改的**：所有 generators/*.js、lib/components.js、lib/layout.js — **零改动**

### 关键实现细节

**lib/palettes.js 结构：**
```js
const PALETTES = {
  default: { /* 当前 COLORS_LIGHT */ },
  pastel: { /* ... */ },
  // ... 19 more
};

const PALETTES_DARK = {
  default: { /* 当前 COLORS_DARK */ },
  // 暂只实现 default dark，其他 dark 按需扩展
};

function getPalette(name, mode = 'light') { ... }
function listPalettes() { return Object.keys(PALETTES); }

module.exports = { PALETTES, PALETTES_DARK, getPalette, listPalettes };
```

**lib/elements.js 改造：**
```js
const { getPalette, listPalettes } = require('./palettes');

let _colorTheme = 'default';
function setColorTheme(name) { _colorTheme = name || 'default'; }
function getColorTheme() { return _colorTheme; }

// 改造 getColor：
function getColor(name) {
  const palette = getPalette(_colorTheme, _theme);
  return palette[name] || palette.gray;
}

// resetSeed 同时重置 colorTheme
const resetSeed = () => { _seed = 10000; _style = 'sketch'; _theme = 'light'; _colorTheme = 'default'; _groupSeq = 1; };
```

**语义色派生规则（每套色板内自动生成，不手写）：**
```js
done:    基于该色板的 gray（stroke 用灰，bg 稍深）
active:  基于该色板的 green（正常绿色映射）
pending: 基于该色板的 orange（正常橙色映射）
```

### config 用法

```json
{
  "title": "前端周会",
  "colorTheme": "pastel",
  "groups": [...]
}
```

不写 colorTheme = default（完全向后兼容）。

## 验证

1. `node generators/mindmap.js` 默认主题，verify 通过（不退化）
2. 新增 `configs/mindmap/theme-showcase.json`，用同一数据切换 5 个代表性主题生成 → 5 张 PNG 对比
3. `verify-all` 全绿（所有 generator 在 default 下不变）
4. gallery.html 加色板预览区（每主题一个色条 + 名称）
5. MCP server 测试：generate_diagram 传入 colorTheme 参数生效
6. validate_config 对非法 colorTheme 给出明确错误

## 学术研究支撑

### 核心发现（影响我们的设计决策）

**1. Color Nameability > Perceptual Distance**
> Reda et al. (2021) "Color Nameability Predicts Inference Accuracy in Spatial Visualizations"
- 颜色的「可命名性」比传统感知指标更能预测用户理解准确度
- 用户面对 prototypical colors（典型蓝、典型红）比 teal、beige、maroon 表现好
- **对我们的启示**：8 个 key 名（blue/green/orange/purple/teal/red/yellow/gray）必须映射到该色板里最「像」这个颜色名的色值。不能为了美观把 blue 映射成灰蓝 — 用户在 config 里写 `"color": "blue"` 期望看到蓝色

**2. Multi-hue Categorical Palettes 胜出**
> Tseng, Wang, Quadri, Szafir (EuroVis 2024) "Revisiting Categorical Color Perception in Scatterplots"
- 多色相分类色板准确度 91.44%，远超单色相 (81.11%)
- 色相变化是主因，但明度变化也有显著辅助作用
- 5 类以内表现最好，超过 5 类显著下降
- **对我们的启示**：每套色板的 8 个颜色必须在色相上充分分散；mindmap 分支色 / gantt group 色的区分度来源于色相差异，不是明度差异

**3. Colorgorical 打分模型**
> Gramazio, Laidlaw, Schloss (IEEE TVCG 2016) "Colorgorical: Creating Discriminable and Preferable Color Palettes"
- 四维打分：Perceptual Distance + Name Difference + Name Uniqueness + Pair Preference
- CIELAB 色空间中 ΔE ≥ 30-40 才能保证分类色板的视觉区分度
- **对我们的启示**：每套色板内 8 个 stroke 颜色之间的 CIELAB ΔE 应 ≥ 30。这是我们质量校验的依据

**4. Crameri et al. — 科学色板**
> Crameri, Shephard, Heron (Nature Communications 2020) "The misuse of colour in science communication"
- Rainbow 色板有严重的感知不均匀问题
- 推荐使用 perceptually uniform 色板
- **对我们的启示**：sequential/连续色板（如 heatmap）不在本次范围内，但如果未来加，不能用 rainbow

**5. ColorBrewer — 地图学色板标准**
> Harrower & Brewer (Cartographic Journal 2003) "ColorBrewer.org"
- qualitative schemes 靠色相差异，不靠明度
- 支持 3-12 个类别
- 有色盲安全标记
- **对我们的启示**：okabe-ito 和 tol-bright 两套色盲安全方案已纳入

### 设计原则（从研究中提炼）

1. **每套色板的 8 个 stroke 色必须色相分散**（多色相 > 单色相，EuroVis 2024）
2. **color key 名必须对应直觉色**（blue 必须看起来是蓝的，Color Nameability 论文）
3. **同一色板内明度要有梯度**（stroke 深 → bg 中 → bgLight 浅，辅助区分）
4. **≤ 8 个分类色**（5 以内最佳，8 是上限，超过认知负荷过高）
5. **提供色盲安全选项**（okabe-ito + tol-bright，科学/无障碍场景必备）
6. **bg/bgLight 饱和度要极低**（< 10%），不抢信息（Datawrapper 原则）

## 配色调研来源

### 学术论文
- Reda et al. (2021) [Color Nameability Predicts Inference Accuracy](https://onlinelibrary.wiley.com/doi/abs/10.1111/cgf.14288) — Color Nameability
- Tseng et al. (EuroVis 2024) [Revisiting Categorical Color Perception](https://arxiv.org/html/2404.03787v2) — Categorical Perception
- Gramazio et al. (IEEE TVCG 2016) [Colorgorical](https://dl.acm.org/doi/abs/10.1109/TVCG.2016.2598918) — Discriminable Palettes
- Crameri et al. (Nature Comm 2020) [Misuse of Colour in Science](https://pubmed.ncbi.nlm.nih.gov/33116149/) — Perceptual Uniformity
- Harrower & Brewer (2003) [ColorBrewer.org](https://www.tandfonline.com/doi/abs/10.1179/000870403235002042) — Cartographic Color Schemes

### 色板来源
- [Dracula Theme Spec](https://draculatheme.com/spec) — Dracula/Alucard Light
- [Solarized](https://ethanschoonover.com/solarized/) — Ethan Schoonover (CIELAB 精算)
- [Gruvbox](https://github.com/morhetz/gruvbox-contrib/blob/master/color.table) — morhetz
- [Rosé Pine](https://rosepinetheme.com/palette/ingredients/) — Main/Moon/Dawn
- [Tokyo Night](https://github.com/folke/tokyonight.nvim) — Storm variant
- [Catppuccin](https://catppuccin.com/palette/) — Latte 14 accent colors
- [Nord](https://www.nordtheme.com/) — Polar Night/Frost/Aurora
- [One Dark](https://github.com/Binaryify/OneDark-Pro) — Atom/VS Code
- [Kanagawa](https://github.com/rebelot/kanagawa.nvim) — Wave palette (浮世绘配色)
- [Everforest](https://github.com/sainnhe/everforest/blob/master/palette.md) — 护眼绿
- [Flexoki](https://stephango.com/flexoki) — Steph Ango (Obsidian CEO，墨水色)
- [Notion Colors](https://matthiasfrank.de/en/notion-colors/) — Light mode 10 colors
- [Okabe-Ito](https://jfly.uni-koeln.de/color/) — 色盲安全 8 色（Nature 推荐）
- [Paul Tol](https://personal.sron.nl/~pault/) — Bright/Vibrant/Muted (色盲安全)
- [D3 Category10](https://d3js.org/) — D3.js 默认色板
- [Tableau 10](https://www.tableau.com/) — 商业数据可视化标准
- [Datawrapper](https://www.datawrapper.de/blog/beautifulcolors/) — 配色原则
- [Carbon Design](https://carbondesignsystem.com/data-visualization/color-palettes/) — IBM
