"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
    forceSimulation,
    forceLink,
    forceManyBody,
    forceCenter,
    forceCollide,
    SimulationNodeDatum,
    SimulationLinkDatum,
} from "d3-force";

// ─────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────
interface PlantData {
    id: string;
    scientific_name: string;
    german_name: string;
    genus: string;
    family: string;
    category: string | null;
    plant_type: string;
    plant_color_hex: string | null;
    score_bee: number | null;
    score_butterfly: number | null;
    score_bird: number | null;
    native: boolean;
    height_min_m: number | null;
    height_max_m: number | null;
}

interface GraphNode extends SimulationNodeDatum {
    id: string;
    label: string;
    radius: number;
    color: string;
    plantData?: PlantData;
    family?: string;
    genus?: string;
}

interface GraphEdge {
    source: string | GraphNode;
    target: string | GraphNode;
    type?: string;
}

interface GraphViewProps {
    width?: number;
    height?: number;
}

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
    "#c5ebe4", // pale mint (like stem in image)
    "#358f7f", // rich teal
];

const FAMILY_COLORS: Record<string, string> = {};

const DEFAULT_COLORS = HENNING_LARSEN_COLORS;

// ─────────────────────────────────────────────────────────────
// Generate graph from plant database
// ─────────────────────────────────────────────────────────────
function generatePlantGraph(
    plants: PlantData[],
    maxNodes = 200
): { nodes: GraphNode[]; edges: GraphEdge[] } {
    const nodes: GraphNode[] = [];
    const edges: GraphEdge[] = [];

    // Sample plants if too many
    const sampled = plants.length > maxNodes
        ? plants.sort(() => Math.random() - 0.5).slice(0, maxNodes)
        : plants;

    // Create nodes from plants
    sampled.forEach((plant, idx) => {
        const totalScore = (plant.score_bee || 0) + (plant.score_butterfly || 0) + (plant.score_bird || 0);
        const radius = Math.max(4, Math.min(20, 4 + totalScore / 15));

        // Use only our defined palette (ignore plant_color_hex from database)
        const color = DEFAULT_COLORS[idx % DEFAULT_COLORS.length];

        nodes.push({
            id: plant.id,
            label: plant.german_name || plant.scientific_name,
            radius,
            color,
            plantData: plant,
            family: plant.family,
            genus: plant.genus,
        });
    });

    // Create edges based on multiple relationship types
    const nodeMap = new Map(nodes.map(n => [n.id, n]));
    const addedEdges = new Set<string>(); // Track to avoid duplicates
    
    const addEdge = (sourceId: string, targetId: string, type: string) => {
        const key = [sourceId, targetId].sort().join("-");
        if (!addedEdges.has(key) && sourceId !== targetId) {
            addedEdges.add(key);
            edges.push({ source: sourceId, target: targetId, type });
        }
    };

    // 1. GROUP BY FAMILY - Primary relationship
    const familyGroups = new Map<string, GraphNode[]>();
    nodes.forEach(node => {
        if (node.family) {
            if (!familyGroups.has(node.family)) {
                familyGroups.set(node.family, []);
            }
            familyGroups.get(node.family)!.push(node);
        }
    });

    familyGroups.forEach((familyNodes) => {
        for (let i = 0; i < familyNodes.length; i++) {
            for (let j = 1; j <= Math.min(2, familyNodes.length - i - 1); j++) {
                if (Math.random() < 0.7) {
                    addEdge(familyNodes[i].id, familyNodes[i + j].id, "family");
                }
            }
        }
    });

    // 2. GROUP BY GENUS - Stronger relationship (same genus = closely related)
    const genusGroups = new Map<string, GraphNode[]>();
    nodes.forEach(node => {
        if (node.genus) {
            if (!genusGroups.has(node.genus)) {
                genusGroups.set(node.genus, []);
            }
            genusGroups.get(node.genus)!.push(node);
        }
    });

    genusGroups.forEach((genusNodes) => {
        // Connect all nodes in same genus (they're very related)
        for (let i = 0; i < genusNodes.length; i++) {
            for (let j = i + 1; j < Math.min(i + 4, genusNodes.length); j++) {
                addEdge(genusNodes[i].id, genusNodes[j].id, "genus");
            }
        }
    });

    // 3. GROUP BY PLANT TYPE (Gehölz, Staude, etc.)
    const typeGroups = new Map<string, GraphNode[]>();
    nodes.forEach(node => {
        const plantType = node.plantData?.plant_type;
        if (plantType) {
            if (!typeGroups.has(plantType)) {
                typeGroups.set(plantType, []);
            }
            typeGroups.get(plantType)!.push(node);
        }
    });

    typeGroups.forEach((typeNodes) => {
        // Sparse connections within type
        for (let i = 0; i < typeNodes.length; i += 3) {
            const j = i + 1 + Math.floor(Math.random() * 2);
            if (j < typeNodes.length && Math.random() < 0.5) {
                addEdge(typeNodes[i].id, typeNodes[j].id, "plant_type");
            }
        }
    });

    // 4. GROUP BY CATEGORY (deciduous-trees-shrubs, conifers, etc.)
    const categoryGroups = new Map<string, GraphNode[]>();
    nodes.forEach(node => {
        const category = node.plantData?.category;
        if (category) {
            if (!categoryGroups.has(category)) {
                categoryGroups.set(category, []);
            }
            categoryGroups.get(category)!.push(node);
        }
    });

    categoryGroups.forEach((categoryNodes) => {
        for (let i = 0; i < categoryNodes.length; i += 4) {
            const j = i + 2 + Math.floor(Math.random() * 3);
            if (j < categoryNodes.length && Math.random() < 0.4) {
                addEdge(categoryNodes[i].id, categoryNodes[j].id, "category");
            }
        }
    });

    // 5. NATIVE SPECIES CONNECTIONS
    const nativeNodes = nodes.filter(n => n.plantData?.native === true);
    for (let i = 0; i < nativeNodes.length; i += 5) {
        const j = i + 3 + Math.floor(Math.random() * 3);
        if (j < nativeNodes.length && Math.random() < 0.3) {
            addEdge(nativeNodes[i].id, nativeNodes[j].id, "native");
        }
    }

    // 6. SIMILAR HEIGHT CONNECTIONS
    const heightGroups = new Map<string, GraphNode[]>();
    nodes.forEach(node => {
        const height = node.plantData?.height_max_m;
        if (height !== null && height !== undefined) {
            const heightCategory = height < 1 ? "ground" : height < 3 ? "shrub" : height < 10 ? "small_tree" : "large_tree";
            if (!heightGroups.has(heightCategory)) {
                heightGroups.set(heightCategory, []);
            }
            heightGroups.get(heightCategory)!.push(node);
        }
    });

    heightGroups.forEach((heightNodes) => {
        for (let i = 0; i < heightNodes.length; i += 6) {
            const j = i + 3 + Math.floor(Math.random() * 4);
            if (j < heightNodes.length && Math.random() < 0.25) {
                addEdge(heightNodes[i].id, heightNodes[j].id, "height");
            }
        }
    });

    // 7. HIGH BIODIVERSITY SCORE CONNECTIONS (ecological hubs)
    const highBioNodes = nodes.filter(n => n.plantData &&
        ((n.plantData.score_bee || 0) + (n.plantData.score_butterfly || 0) + (n.plantData.score_bird || 0)) > 60
    );

    for (let i = 0; i < highBioNodes.length; i++) {
        for (let j = i + 1; j < Math.min(i + 3, highBioNodes.length); j++) {
            if (Math.random() < 0.5) {
                addEdge(highBioNodes[i].id, highBioNodes[j].id, "biodiversity");
            }
        }
    }

    // 8. POLLINATOR SPECIALIST CONNECTIONS (high bee scores together)
    const pollinatorNodes = nodes.filter(n => (n.plantData?.score_bee || 0) > 30);
    for (let i = 0; i < pollinatorNodes.length; i += 3) {
        const j = i + 1 + Math.floor(Math.random() * 2);
        if (j < pollinatorNodes.length && Math.random() < 0.35) {
            addEdge(pollinatorNodes[i].id, pollinatorNodes[j].id, "pollinator");
        }
    }

    return { nodes, edges };
}

// Fallback random graph generator
function generateRandomGraph(
    nodeCount: number,
    edgeDensity: number
): { nodes: GraphNode[]; edges: GraphEdge[] } {
    const nodes: GraphNode[] = [];
    const edges: GraphEdge[] = [];

    for (let i = 0; i < nodeCount; i++) {
        const isHub = Math.random() < 0.08;
        nodes.push({
            id: `n${i}`,
            label: `Node ${i}`,
            radius: isHub ? 8 + Math.random() * 12 : 2 + Math.random() * 5,
            color: DEFAULT_COLORS[Math.floor(Math.random() * DEFAULT_COLORS.length)],
        });
    }

    for (let i = 0; i < nodeCount; i++) {
        const numEdges = Math.floor(Math.random() * edgeDensity) + 1;
        for (let j = 0; j < numEdges; j++) {
            const target = Math.floor(Math.random() * nodeCount);
            if (target !== i) {
                edges.push({ source: `n${i}`, target: `n${target}` });
            }
        }
    }

    return { nodes, edges };
}

// ─────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────
export const GraphView: React.FC<GraphViewProps> = ({
    width = 900,
    height = 900,
}) => {
    const svgRef = useRef<SVGSVGElement>(null);
    const [nodes, setNodes] = useState<GraphNode[]>([]);
    const [edges, setEdges] = useState<GraphEdge[]>([]);
    const [hovered, setHovered] = useState<string | null>(null);
    const [dragging, setDragging] = useState<string | null>(null);
    const [selectedNode, setSelectedNode] = useState<string | null>(null);
    const [showInfoPanel, setShowInfoPanel] = useState(false);
    const [plantData, setPlantData] = useState<PlantData[] | null>(null);
    const [loading, setLoading] = useState(true);
    const [dataSource, setDataSource] = useState<"database" | "random">("database");
    const [nodeCounter, setNodeCounter] = useState(0);

    // Zoom / pan state
    const [zoom, setZoom] = useState(1);
    const [pan, setPan] = useState({ x: 0, y: 0 });
    const [isPanning, setIsPanning] = useState(false);
    const panStart = useRef({ x: 0, y: 0, panX: 0, panY: 0 });

    // Simulation ref
    const simulationRef = useRef<ReturnType<typeof forceSimulation<GraphNode>> | null>(null);

    // Load plant database
    useEffect(() => {
        const loadPlantData = async () => {
            try {
                const response = await fetch("/plants_frontend.json");
                if (response.ok) {
                    const data = await response.json();
                    console.log("Loaded plants:", data.length);
                    setPlantData(data);
                    setDataSource("database");
                } else {
                    console.error("Failed to load plants:", response.status);
                    setDataSource("random");
                }
            } catch (err) {
                console.error("Error loading plants:", err);
                setDataSource("random");
            }
            setLoading(false);
        };
        loadPlantData();
    }, []);

    // Initialize graph and simulation
    useEffect(() => {
        if (loading) return;

        let initialNodes: GraphNode[];
        let initialEdges: GraphEdge[];

        if (dataSource === "database" && plantData && plantData.length > 0) {
            const result = generatePlantGraph(plantData, 150);
            initialNodes = result.nodes;
            initialEdges = result.edges;
        } else {
            const result = generateRandomGraph(100, 3);
            initialNodes = result.nodes;
            initialEdges = result.edges;
        }

        // Setup force simulation
        const simulation = forceSimulation<GraphNode>(initialNodes)
            .force(
                "link",
                forceLink<GraphNode, SimulationLinkDatum<GraphNode>>(initialEdges as SimulationLinkDatum<GraphNode>[])
                    .id((d) => d.id)
                    .distance(80)
                    .strength(0.15)
            )
            .force("charge", forceManyBody().strength(-50))
            .force("center", forceCenter(width / 2, height / 2))
            .force("collide", forceCollide<GraphNode>().radius((d) => d.radius + 5));

        simulationRef.current = simulation;

        // Throttled tick update for performance
        let frameId: number;
        simulation.on("tick", () => {
            cancelAnimationFrame(frameId);
            frameId = requestAnimationFrame(() => {
                setNodes([...initialNodes]);
                setEdges([...initialEdges]);
            });
        });

        // Run simulation then stop
        simulation.alpha(1).restart();
        setTimeout(() => simulation.stop(), 3000);

        // Set initial node counter
        setNodeCounter(initialNodes.length);

        return () => {
            simulation.stop();
            cancelAnimationFrame(frameId);
        };
    }, [width, height, loading, dataSource, plantData]);

    // ───────────── Add new node ─────────────
    const addNode = useCallback(
        (x: number, y: number, connectToNearest = true) => {
            const newId = `n${nodeCounter}`;
            const newNode: GraphNode = {
                id: newId,
                label: `New Plant ${nodeCounter}`,
                x,
                y,
                radius: 5 + Math.random() * 8,
                color: DEFAULT_COLORS[Math.floor(Math.random() * DEFAULT_COLORS.length)],
            };

            setNodes((prev) => {
                const updated = [...prev, newNode];

                // Add to simulation
                if (simulationRef.current) {
                    simulationRef.current.nodes(updated);
                    simulationRef.current.alpha(0.5).restart();
                    setTimeout(() => simulationRef.current?.stop(), 2000);
                }

                return updated;
            });

            // Connect to nearest nodes or selected node
            if (connectToNearest && nodes.length > 0) {
                const connectTo = selectedNode
                    ? [selectedNode]
                    : nodes
                        .map((n) => ({
                            id: n.id,
                            dist: Math.hypot((n.x ?? 0) - x, (n.y ?? 0) - y),
                        }))
                        .sort((a, b) => a.dist - b.dist)
                        .slice(0, Math.min(3, Math.ceil(Math.random() * 3)))
                        .map((n) => n.id);

                const newEdges: GraphEdge[] = connectTo.map((targetId) => ({
                    source: newId,
                    target: targetId,
                }));

                setEdges((prev) => [...prev, ...newEdges]);
            }


            setNodeCounter((c) => c + 1);
            setSelectedNode(null);
        },
        [nodeCounter, nodes, selectedNode]
    );

    // Convert screen coords to graph coords
    const screenToGraph = useCallback(
        (sx: number, sy: number) => ({
            x: (sx - pan.x) / zoom,
            y: (sy - pan.y) / zoom,
        }),
        [pan, zoom]
    );

    // ───────────── Double-click to add node ─────────────
    const handleDoubleClick = useCallback(
        (e: React.MouseEvent) => {
            const svg = svgRef.current;
            if (!svg) return;
            const rect = svg.getBoundingClientRect();
            const { x, y } = screenToGraph(e.clientX - rect.left, e.clientY - rect.top);
            addNode(x, y);
        },
        [addNode, screenToGraph]
    );

    // ───────────── Dragging nodes ─────────────
    const dragStartPos = useRef<{ x: number; y: number } | null>(null);
    
    const handlePointerDown = (e: React.PointerEvent, nodeId: string) => {
        e.stopPropagation();
        (e.target as Element).setPointerCapture(e.pointerId);
        setDragging(nodeId);
        
        // Record start position to detect clicks vs drags
        dragStartPos.current = { x: e.clientX, y: e.clientY };

        // Select node on click (for connecting new nodes)
        setSelectedNode(nodeId);

        // Stop simulation during drag for smooth movement
        if (simulationRef.current) {
            simulationRef.current.stop();
        }
    };
    
    const handleNodeClick = (nodeId: string, wasDragged: boolean) => {
        if (!wasDragged) {
            // It was a click, not a drag - show info panel
            setSelectedNode(nodeId);
            setShowInfoPanel(true);
        }
    };

    const handlePointerMove = useCallback(
        (e: React.PointerEvent) => {
            if (dragging) {
                const svg = svgRef.current;
                if (!svg) return;
                const rect = svg.getBoundingClientRect();
                const { x, y } = screenToGraph(e.clientX - rect.left, e.clientY - rect.top);

                // Direct update for smooth dragging
                setNodes((prev) => {
                    const node = prev.find(n => n.id === dragging);
                    if (node) {
                        node.x = x;
                        node.y = y;
                        node.fx = x;
                        node.fy = y;
                    }
                    return [...prev];
                });
            } else if (isPanning) {
                const dx = e.clientX - panStart.current.x;
                const dy = e.clientY - panStart.current.y;
                setPan({ x: panStart.current.panX + dx, y: panStart.current.panY + dy });
            }
        },
        [dragging, isPanning, screenToGraph]
    );

    const handlePointerUp = useCallback((e: React.PointerEvent) => {
        if (dragging) {
            // Check if it was a click (minimal movement) or a drag
            const wasDragged = dragStartPos.current 
                ? Math.abs(e.clientX - dragStartPos.current.x) > 5 || 
                  Math.abs(e.clientY - dragStartPos.current.y) > 5
                : false;
            
            // If it was a click, show info panel
            if (!wasDragged) {
                handleNodeClick(dragging, wasDragged);
            }
            
            // Unfix node position
            setNodes((prev) =>
                prev.map((n) => {
                    if (n.id === dragging) {
                        n.fx = null;
                        n.fy = null;
                    }
                    return n;
                })
            );
            
            dragStartPos.current = null;
        }
        setDragging(null);
        setIsPanning(false);
    }, [dragging]);

    // ───────────── Pan background ─────────────
    const handleBgPointerDown = (e: React.PointerEvent) => {
        setIsPanning(true);
        panStart.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
        (e.target as Element).setPointerCapture(e.pointerId);
    };

    // ───────────── Zoom via wheel ─────────────
    useEffect(() => {
        const svg = svgRef.current;
        if (!svg) return;
        const onWheel = (e: WheelEvent) => {
            e.preventDefault();
            const rect = svg.getBoundingClientRect();
            const mx = e.clientX - rect.left;
            const my = e.clientY - rect.top;

            const factor = e.deltaY < 0 ? 1.1 : 0.9;
            const newZoom = Math.min(6, Math.max(0.1, zoom * factor));

            const newPanX = mx - ((mx - pan.x) / zoom) * newZoom;
            const newPanY = my - ((my - pan.y) / zoom) * newZoom;

            setZoom(newZoom);
            setPan({ x: newPanX, y: newPanY });
        };
        svg.addEventListener("wheel", onWheel, { passive: false });
        return () => svg.removeEventListener("wheel", onWheel);
    }, [zoom, pan]);

    // Build node lookup for edges
    const nodeMap = new Map(nodes.map((n) => [n.id, n]));

    // Get connected nodes with their relationship types
    const getConnectedNodes = (nodeId: string): { node: GraphNode; type: string }[] => {
        const connected: { node: GraphNode; type: string }[] = [];
        edges.forEach(edge => {
            const srcId = typeof edge.source === "string" ? edge.source : edge.source.id;
            const tgtId = typeof edge.target === "string" ? edge.target : edge.target.id;
            const edgeType = edge.type || "related";
            if (srcId === nodeId) {
                const node = nodeMap.get(tgtId);
                if (node) connected.push({ node, type: edgeType });
            } else if (tgtId === nodeId) {
                const node = nodeMap.get(srcId);
                if (node) connected.push({ node, type: edgeType });
            }
        });
        return connected;
    };

    // Format connection type for display
    const formatConnectionType = (type: string): string => {
        const labels: Record<string, string> = {
            family: "Same Family",
            genus: "Same Genus",
            plant_type: "Same Type",
            category: "Same Category",
            native: "Native Species",
            height: "Similar Height",
            biodiversity: "Biodiversity Hub",
            pollinator: "Pollinator Support",
            related: "Related",
        };
        return labels[type] || type;
    };

    // Get selected node data
    const selectedNodeData = selectedNode ? nodeMap.get(selectedNode) : null;
    const connectedNodesWithType = selectedNode ? getConnectedNodes(selectedNode) : [];

    // Close info panel when clicking background
    const handleBgClick = () => {
        if (showInfoPanel) {
            setShowInfoPanel(false);
            setSelectedNode(null);
        }
    };

    return (
        <div style={{ position: "relative", width: "100%", height, display: "flex" }}>
            {/* Main Graph Container */}
            <div style={{ flex: 1, position: "relative", minWidth: 0 }}>
                <svg
                    ref={svgRef}
                    width="100%"
                    height={height}
                    viewBox={`0 0 ${showInfoPanel ? width - 340 : width} ${height}`}
                    style={{
                        background: "#ffffff",
                        cursor: isPanning ? "grabbing" : "grab",
                        touchAction: "none",
                    }}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerLeave={handlePointerUp}
                onDoubleClick={handleDoubleClick}
            >
                {/* Background for panning */}
                <rect
                    width={width}
                    height={height}
                    fill="transparent"
                    onPointerDown={handleBgPointerDown}
                />

                <g transform={`translate(${pan.x},${pan.y}) scale(${zoom})`}>
                    {/* Organic curved edges (like tree branches) */}
                    {edges.map((edge, idx) => {
                        const src = typeof edge.source === "string" ? nodeMap.get(edge.source) : edge.source;
                        const tgt = typeof edge.target === "string" ? nodeMap.get(edge.target) : edge.target;
                        if (!src || !tgt || src.x == null || tgt.x == null) return null;

                        const isHighlighted =
                            hovered && (src.id === hovered || tgt.id === hovered);

                        // Create organic curved path (cubic bezier)
                        const dx = (tgt.x ?? 0) - (src.x ?? 0);
                        const dy = (tgt.y ?? 0) - (src.y ?? 0);
                        const dist = Math.sqrt(dx * dx + dy * dy);

                        // Control points for organic curve
                        const curvature = 0.3 + Math.random() * 0.2;
                        const midX = ((src.x ?? 0) + (tgt.x ?? 0)) / 2;
                        const midY = ((src.y ?? 0) + (tgt.y ?? 0)) / 2;

                        // Perpendicular offset for natural curve
                        const perpX = -dy / dist * curvature * dist * 0.3;
                        const perpY = dx / dist * curvature * dist * 0.3;

                        const cx = midX + perpX;
                        const cy = midY + perpY;

                        const pathD = `M ${src.x} ${src.y} Q ${cx} ${cy} ${tgt.x} ${tgt.y}`;

                        return (
                            <path
                                key={idx}
                                d={pathD}
                                fill="none"
                                stroke={isHighlighted ? "#2d8a7b" : "#c5ebe4"}
                                strokeWidth={isHighlighted ? 3 : 1.5}
                                strokeOpacity={isHighlighted ? 1 : 0.7}
                                strokeLinecap="round"
                            />
                        );
                    })}

                    {/* Nodes (organic berries) */}
                    {nodes.map((node) => {
                        if (node.x == null || node.y == null) return null;
                        const isHov = hovered === node.id;
                        const isSelected = selectedNode === node.id;
                        return (
                            <g key={node.id}>
                                {/* Soft shadow (no blur for performance) */}
                                <circle
                                    cx={(node.x ?? 0) + 1}
                                    cy={(node.y ?? 0) + 1}
                                    r={node.radius}
                                    fill="rgba(45, 138, 123, 0.2)"
                                />
                                {/* Main berry/node */}
                                <circle
                                    cx={node.x}
                                    cy={node.y}
                                    r={node.radius * (isHov ? 1.15 : 1)}
                                    fill={node.color}
                                    stroke={isHov || isSelected ? "#1f6b5f" : "rgba(255,255,255,0.5)"}
                                    strokeWidth={isHov ? 2 : 0.5}
                                    style={{ cursor: "pointer" }}
                                    onPointerDown={(e) => handlePointerDown(e, node.id)}
                                    onPointerEnter={() => setHovered(node.id)}
                                    onPointerLeave={() => setHovered(null)}
                                />
                                {/* Highlight shine */}
                                <circle
                                    cx={(node.x ?? 0) - node.radius * 0.25}
                                    cy={(node.y ?? 0) - node.radius * 0.25}
                                    r={node.radius * 0.15}
                                    fill="rgba(255,255,255,0.4)"
                                    style={{ pointerEvents: "none" }}
                                />
                                {(isHov || isSelected) && (
                                    <text
                                        x={node.x}
                                        y={node.y - node.radius - 10}
                                        textAnchor="middle"
                                        fill="#1f6b5f"
                                        fontSize={11}
                                        fontWeight={600}
                                        fontFamily="system-ui, -apple-system, sans-serif"
                                        style={{
                                            pointerEvents: "none"
                                        }}
                                    >
                                        {node.label}
                                    </text>
                                )}
                            </g>
                        );
                    })}
                </g>
            </svg>
            </div>

            {/* Info Panel - Slides in from right, outside the graph */}
            {showInfoPanel && selectedNodeData && (
                <div
                    style={{
                        width: 340,
                        height: "100%",
                        background: "#fff",
                        borderLeft: "1px solid #e5e5e5",
                        overflowY: "auto",
                        fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif",
                        flexShrink: 0,
                    }}
                >
                    {/* Header */}
                    <div style={{
                        padding: "24px 24px 20px",
                        borderBottom: "1px solid #e5e5e5",
                        position: "relative",
                    }}>
                        <button
                            onClick={() => { setShowInfoPanel(false); setSelectedNode(null); }}
                            style={{
                                position: "absolute",
                                top: 20,
                                right: 20,
                                background: "transparent",
                                border: "1px solid #ddd",
                                borderRadius: 4,
                                width: 32,
                                height: 32,
                                cursor: "pointer",
                                color: "#666",
                                fontSize: 18,
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                            }}
                        >
                            ×
                        </button>
                        <div style={{ fontSize: 10, color: "#999", letterSpacing: "0.1em", marginBottom: 8, textTransform: "uppercase" }}>
                            Species Details
                        </div>
                        <div style={{ fontSize: 20, fontWeight: 600, color: "#1a1a1a", lineHeight: 1.3 }}>
                            {selectedNodeData.plantData?.german_name || selectedNodeData.label}
                        </div>
                        <div style={{ fontSize: 14, color: "#666", fontStyle: "italic", marginTop: 4 }}>
                            {selectedNodeData.plantData?.scientific_name || ""}
                        </div>
                    </div>

                    {/* Plant Info */}
                    {selectedNodeData.plantData && (
                        <div style={{ padding: "20px 24px" }}>
                            {/* Taxonomy Section */}
                            <div style={{ marginBottom: 24 }}>
                                <div style={{ 
                                    fontSize: 10, 
                                    color: "#999", 
                                    letterSpacing: "0.1em", 
                                    marginBottom: 12,
                                    textTransform: "uppercase",
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 8,
                                }}>
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#2d8a7b" strokeWidth="2">
                                        <path d="M12 2L12 22M12 2C14.5 4 17 6 17 10C17 14 14.5 16 12 18M12 2C9.5 4 7 6 7 10C7 14 9.5 16 12 18" />
                                    </svg>
                                    Taxonomy
                                </div>
                                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                                    <div>
                                        <div style={{ fontSize: 11, color: "#999", marginBottom: 4 }}>Family</div>
                                        <div style={{ fontSize: 14, color: "#1a1a1a", fontWeight: 500 }}>
                                            {selectedNodeData.plantData.family || "—"}
                                        </div>
                                    </div>
                                    <div>
                                        <div style={{ fontSize: 11, color: "#999", marginBottom: 4 }}>Genus</div>
                                        <div style={{ fontSize: 14, color: "#1a1a1a", fontWeight: 500 }}>
                                            {selectedNodeData.plantData.genus || "—"}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Biodiversity Scores */}
                            <div style={{ marginBottom: 24 }}>
                                <div style={{ 
                                    fontSize: 10, 
                                    color: "#999", 
                                    letterSpacing: "0.1em", 
                                    marginBottom: 12,
                                    textTransform: "uppercase",
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 8,
                                }}>
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#2d8a7b" strokeWidth="2">
                                        <circle cx="12" cy="12" r="10" />
                                        <path d="M12 6V12L16 14" />
                                    </svg>
                                    Biodiversity Index
                                </div>
                                <div style={{ display: "flex", gap: 16 }}>
                                    {/* Bee Score */}
                                    <div style={{ flex: 1, textAlign: "center" }}>
                                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#2d8a7b" strokeWidth="1.5" style={{ marginBottom: 6 }}>
                                            <ellipse cx="12" cy="14" rx="6" ry="5" />
                                            <ellipse cx="12" cy="14" rx="6" ry="5" fill="#2d8a7b" fillOpacity="0.1" />
                                            <circle cx="12" cy="7" r="3" />
                                            <path d="M9 5L6 2M15 5L18 2" />
                                            <path d="M9 14H15M9 16H15" stroke="#2d8a7b" strokeWidth="1" />
                                        </svg>
                                        <div style={{ fontSize: 18, fontWeight: 600, color: "#1a1a1a" }}>
                                            {selectedNodeData.plantData.score_bee ?? "—"}
                                        </div>
                                        <div style={{ fontSize: 10, color: "#999", marginTop: 2 }}>Pollinator</div>
                                    </div>
                                    {/* Butterfly Score */}
                                    <div style={{ flex: 1, textAlign: "center" }}>
                                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#2d8a7b" strokeWidth="1.5" style={{ marginBottom: 6 }}>
                                            <path d="M12 4V20" />
                                            <path d="M5 8C3 6 2 4 4 3C6 2 8 4 10 7C11 9 12 10 12 12C12 10 13 9 14 7C16 4 18 2 20 3C22 4 21 6 19 8C17 10 14 11 12 12" fill="#2d8a7b" fillOpacity="0.1" />
                                            <path d="M5 8C3 6 2 4 4 3C6 2 8 4 10 7C11 9 12 10 12 12C12 10 13 9 14 7C16 4 18 2 20 3C22 4 21 6 19 8C17 10 14 11 12 12" />
                                            <path d="M6 16C4 17 3 19 5 20C7 21 9 19 11 16C11.5 15 12 14 12 12C12 14 12.5 15 13 16C15 19 17 21 19 20C21 19 20 17 18 16C16 15 14 14 12 12" fill="#2d8a7b" fillOpacity="0.1" />
                                            <path d="M6 16C4 17 3 19 5 20C7 21 9 19 11 16C11.5 15 12 14 12 12C12 14 12.5 15 13 16C15 19 17 21 19 20C21 19 20 17 18 16C16 15 14 14 12 12" />
                                        </svg>
                                        <div style={{ fontSize: 18, fontWeight: 600, color: "#1a1a1a" }}>
                                            {selectedNodeData.plantData.score_butterfly ?? "—"}
                                        </div>
                                        <div style={{ fontSize: 10, color: "#999", marginTop: 2 }}>Butterfly</div>
                                    </div>
                                    {/* Bird Score */}
                                    <div style={{ flex: 1, textAlign: "center" }}>
                                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#2d8a7b" strokeWidth="1.5" style={{ marginBottom: 6 }}>
                                            <path d="M12 8C14 6 18 6 20 8C22 10 21 14 18 14L12 12L6 14C3 14 2 10 4 8C6 6 10 6 12 8Z" fill="#2d8a7b" fillOpacity="0.1" />
                                            <path d="M12 8C14 6 18 6 20 8C22 10 21 14 18 14L12 12L6 14C3 14 2 10 4 8C6 6 10 6 12 8Z" />
                                            <circle cx="8" cy="10" r="1" fill="#2d8a7b" />
                                            <path d="M12 12V18M10 20H14" />
                                        </svg>
                                        <div style={{ fontSize: 18, fontWeight: 600, color: "#1a1a1a" }}>
                                            {selectedNodeData.plantData.score_bird ?? "—"}
                                        </div>
                                        <div style={{ fontSize: 10, color: "#999", marginTop: 2 }}>Avian</div>
                                    </div>
                                </div>
                            </div>

                            {/* Native Status */}
                            <div style={{ 
                                display: "flex", 
                                alignItems: "center", 
                                gap: 10,
                                padding: "12px 16px",
                                background: selectedNodeData.plantData.native ? "#f0faf8" : "#fafafa",
                                borderRadius: 8,
                                border: `1px solid ${selectedNodeData.plantData.native ? "#c5ebe4" : "#e5e5e5"}`,
                            }}>
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={selectedNodeData.plantData.native ? "#2d8a7b" : "#999"} strokeWidth="2">
                                    {selectedNodeData.plantData.native ? (
                                        <path d="M12 2L12 22M12 2C9 5 7 8 7 12C7 16 9 19 12 22M12 2C15 5 17 8 17 12C17 16 15 19 12 22M5 12H19" />
                                    ) : (
                                        <circle cx="12" cy="12" r="10" />
                                    )}
                                </svg>
                                <div>
                                    <div style={{ fontSize: 13, fontWeight: 500, color: "#1a1a1a" }}>
                                        {selectedNodeData.plantData.native ? "Native Species" : "Introduced Species"}
                                    </div>
                                    <div style={{ fontSize: 11, color: "#666" }}>
                                        {selectedNodeData.plantData.native ? "Indigenous to region" : "Non-native origin"}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Connected Plants Section */}
                    {connectedNodesWithType.length > 0 && (
                        <div style={{ 
                            padding: "20px 24px", 
                            borderTop: "1px solid #e5e5e5",
                        }}>
                            <div style={{ 
                                fontSize: 10, 
                                color: "#999", 
                                letterSpacing: "0.1em", 
                                marginBottom: 12,
                                textTransform: "uppercase",
                                display: "flex",
                                alignItems: "center",
                                gap: 8,
                            }}>
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#2d8a7b" strokeWidth="2">
                                    <circle cx="6" cy="6" r="3" />
                                    <circle cx="18" cy="18" r="3" />
                                    <path d="M8.5 8.5L15.5 15.5" />
                                    <circle cx="18" cy="6" r="3" />
                                    <path d="M15.5 8.5L8.5 15.5" />
                                    <circle cx="6" cy="18" r="3" />
                                </svg>
                                Related Species ({connectedNodesWithType.length})
                            </div>
                            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                                {connectedNodesWithType.slice(0, 6).map(({ node, type }, idx) => (
                                    <div
                                        key={idx}
                                        onClick={() => setSelectedNode(node.id)}
                                        style={{
                                            display: "flex",
                                            alignItems: "center",
                                            gap: 12,
                                            padding: "10px 12px",
                                            background: "#fafafa",
                                            borderRadius: 6,
                                            cursor: "pointer",
                                            border: "1px solid transparent",
                                            transition: "all 0.15s",
                                        }}
                                        onMouseEnter={(e) => {
                                            e.currentTarget.style.background = "#f0faf8";
                                            e.currentTarget.style.borderColor = "#c5ebe4";
                                        }}
                                        onMouseLeave={(e) => {
                                            e.currentTarget.style.background = "#fafafa";
                                            e.currentTarget.style.borderColor = "transparent";
                                        }}
                                    >
                                        <div
                                            style={{
                                                width: 10,
                                                height: 10,
                                                borderRadius: "50%",
                                                background: node.color,
                                                flexShrink: 0,
                                            }}
                                        />
                                        <div style={{ flex: 1, minWidth: 0 }}>
                                            <div style={{ 
                                                fontSize: 13, 
                                                fontWeight: 500, 
                                                color: "#1a1a1a",
                                                whiteSpace: "nowrap",
                                                overflow: "hidden",
                                                textOverflow: "ellipsis",
                                            }}>
                                                {node.plantData?.german_name || node.label}
                                            </div>
                                            <div style={{ 
                                                display: "flex",
                                                alignItems: "center",
                                                gap: 8,
                                                marginTop: 2,
                                            }}>
                                                <span style={{
                                                    fontSize: 10,
                                                    color: "#fff",
                                                    background: type === "genus" ? "#2d8a7b" : 
                                                               type === "family" ? "#3d9d8b" : 
                                                               type === "plant_type" ? "#5ab8a8" : 
                                                               type === "category" ? "#7ed0c4" : 
                                                               type === "height" ? "#a5e5dc" : "#2d8a7b",
                                                    padding: "2px 6px",
                                                    borderRadius: 10,
                                                    fontWeight: 500,
                                                }}>
                                                    {formatConnectionType(type)}
                                                </span>
                                            </div>
                                        </div>
                                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ccc" strokeWidth="2">
                                            <path d="M9 18L15 12L9 6" />
                                        </svg>
                                    </div>
                                ))}
                                {connectedNodesWithType.length > 6 && (
                                    <div style={{ fontSize: 12, color: "#999", textAlign: "center", padding: 8 }}>
                                        +{connectedNodesWithType.length - 6} more connections
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Footer */}
                    <div style={{ 
                        padding: "16px 24px", 
                        borderTop: "1px solid #e5e5e5",
                        background: "#fafafa",
                    }}>
                        <div style={{ fontSize: 11, color: "#999", lineHeight: 1.5 }}>
                            Connected by: family, genus, plant type, category, height similarity, and biodiversity scores.
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default GraphView;
