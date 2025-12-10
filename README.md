# 🌿 Plant Network Graph Visualization

An interactive force-directed graph visualization for **Henning Larsen / Ramboll** that displays plant biodiversity data as an organic network of branches and nodes. Built with Next.js, React, TypeScript, and D3-force.

![Plants](https://img.shields.io/badge/Plants-150+-2d8a7b) ![Next.js](https://img.shields.io/badge/Next.js-16.0.8-black) ![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue) ![Henning Larsen](https://img.shields.io/badge/Henning%20Larsen-Ramboll-3d9d8b)

---

## 🚀 Quick Start

### Prerequisites
- **Node.js** 18+ installed
- **npm** or **yarn**

### Installation

1. **Navigate to the project folder:**
   ```powershell
   cd "c:\Users\LEGION\Desktop\Final prototype\Graph Viwer"
   ```

2. **Install dependencies:**
   ```powershell
   npm install
   ```

3. **Run the development server:**
   ```powershell
   npm run dev
   ```

4. **Open in browser:**
   ```
   http://localhost:3000
   ```

---

## 🎮 Interaction Controls

| Action | How To |
|--------|--------|
| **Move nodes** | Click and drag any node |
| **Pan view** | Click and drag the background |
| **Zoom in/out** | Scroll wheel |
| **Add new node** | Double-click on empty space |
| **View plant name** | Hover over any node |

---

## 🎨 Color Theme

The visualization uses the **Henning Larsen / Ramboll Plant Discovery** color palette:

| Color | Hex Code | Usage |
|-------|----------|-------|
| Primary Teal | `#2d8a7b` | Main node color, highlights |
| Bright Teal | `#3d9d8b` | Node variation |
| Deep Teal | `#1f6b5f` | Labels, borders |
| Pale Mint | `#c5ebe4` | Branches/edges |
| White | `#ffffff` | Background |

---

## 🎨 How to Change Colors

All colors are defined in **`GraphView.tsx`** at the top of the file.

### 1. Change Node Colors

Find this section around **line 55-75**:

```tsx
// ─────────────────────────────────────────────────────────────
// Henning Larsen / Ramboll palette (teal-green-blue gradient)
// ─────────────────────────────────────────────────────────────
const HENNING_LARSEN_COLORS = [
    "#2d8a7b", // primary teal (matches website button)
    "#3d9d8b", // bright teal
    "#4aa897", // medium teal
    "#5bb5a3", // light teal
    "#2a7d6f", // deep teal
    "#1f6b5f", // darker teal
    "#45a08e", // fresh teal
    "#6bc4b4", // pale teal
    "#7ed1c3", // very light teal
    "#a8e0d5", // soft mint
    "#c5ebe4", // pale mint
    "#358f7f", // rich teal
];
```

**To change:** Replace the hex color codes with your preferred colors.

#### Example Alternative Palettes:

**🌊 Ocean Blues:**
```tsx
const HENNING_LARSEN_COLORS = [
    "#1a365d", "#2c5282", "#2b6cb0", "#3182ce",
    "#4299e1", "#63b3ed", "#90cdf4", "#bee3f8",
];
```

**🌸 Warm Coral:**
```tsx
const HENNING_LARSEN_COLORS = [
    "#c53030", "#e53e3e", "#fc8181", "#feb2b2",
    "#ed8936", "#f6ad55", "#fbd38d", "#feebc8",
];
```

---

### 2. Change Background Color

Find around **line 460**:

```tsx
style={{
    background: "#ffffff",  // Clean white like website
    cursor: isPanning ? "grabbing" : "grab",
    touchAction: "none",
}}
```

**Options:**
```tsx
background: "#f8fffe",  // Very subtle teal tint
background: "#fafafa",  // Light gray
background: "#1a1a2e",  // Dark mode
```

---

### 3. Change Branch/Edge Colors

Find around **line 510**:

```tsx
stroke={isHighlighted ? "#2d8a7b" : "#c5ebe4"}
strokeWidth={isHighlighted ? 3 : 1.5}
```

- `"#2d8a7b"` = highlighted branch (on hover)
- `"#c5ebe4"` = normal branch color (pale mint)

---

### 4. Change Label Colors

Find around **line 565**:

```tsx
fill="#1f6b5f"  // Dark teal for readability
```

---

## 📊 Data Source

The visualization loads plant data from:
```
public/plants_frontend.json
```

This file contains **12,000+ plant species** with:
- Scientific names & German names
- Plant families & genera
- Biodiversity scores (bee, butterfly, bird)
- Native status
- Growth characteristics

---

## 🔧 Configuration Options

### Change Number of Displayed Plants

In `GraphView.tsx`, find around **line 250**:

```tsx
const result = generatePlantGraph(plantData, 150);  // 150 plants for smooth performance
```

Adjust the number:
- `75` - Very fast, minimal nodes
- `150` - **Default** (balanced)
- `250` - More plants, may reduce smoothness
- `400` - Maximum detail (slower on some devices)

### Change Node Sizes

In `generatePlantGraph` function around **line 92**:

```tsx
const radius = Math.max(4, Math.min(20, 4 + totalScore / 15));
```

- `Math.max(4, ...)` - minimum node size
- `Math.min(20, ...)` - maximum node size
- Higher biodiversity scores = larger nodes

---

## ⚡ Performance Tips

The visualization is optimized for smooth interaction:

1. **Simulation stops during drag** - No lag when moving nodes
2. **No blur effects** - Removed for better performance
3. **RequestAnimationFrame** - Throttled updates
4. **150 nodes default** - Optimal balance

If you experience lag:
- Reduce node count to `100` or `75`
- Close other browser tabs
- Use Chrome or Edge for best performance

---

## 📁 Project Structure

```
Graph Viwer/
├── GraphView.tsx          # Main visualization component
├── pages/
│   └── index.tsx          # Next.js page wrapper
├── public/
│   └── plants_frontend.json   # Plant database
├── package.json           # Dependencies
├── tsconfig.json          # TypeScript config
└── README.md              # This file
```

---

## 🛠️ Troubleshooting

### "Cannot find module" error
```powershell
npm install
```

### Port 3000 already in use
```powershell
npx kill-port 3000
npm run dev
```

### Plants not loading (showing random nodes)
Make sure `plants_frontend.json` exists in the `public/` folder:
```powershell
Copy-Item "..\SOURCE DATA\plants_frontend.json" -Destination "public\"
```

### Laggy movement
Reduce plant count in `GraphView.tsx`:
```tsx
const result = generatePlantGraph(plantData, 100);
```

---

## 🏢 Credits

**Project:** Plant Discovery - Biodiversity Visualization  
**Client:** Henning Larsen / Ramboll  
**Technology:** Next.js, React, TypeScript, D3-force

---

Made with 🌱 for sustainable landscape design
