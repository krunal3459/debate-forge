import React, { useEffect, useRef, useState } from "react";
import * as d3 from "d3";
import { X, HelpCircle, User, Cpu, Sparkles } from "lucide-react";

export default function ArgumentGraph({ rounds, topic, userStance }) {
  const svgRef = useRef(null);
  const containerRef = useRef(null);
  const [selectedNode, setSelectedNode] = useState(null);

  useEffect(() => {
    if (!svgRef.current || !containerRef.current) return;

    // Clear previous SVG contents
    const svgElement = d3.select(svgRef.current);
    svgElement.selectAll("*").remove();

    // Determine dimensions based on parent container
    const width = containerRef.current.clientWidth || 600;
    const height = containerRef.current.clientHeight || 450;

    // 1. Build Nodes and Links from Rounds data
    const nodes = [
      {
        id: "topic",
        label: "Topic: " + (topic.length > 25 ? topic.slice(0, 25) + "..." : topic),
        fullText: topic,
        type: "topic",
        speaker: "system",
        group: 0
      }
    ];
    
    const links = [];

    rounds.forEach((r, idx) => {
      const N = r.round_number;

      // User node
      nodes.push({
        id: `user_${N}`,
        label: r.user_summary || `User Arg ${N}`,
        fullText: r.user_argument,
        type: "user",
        speaker: "user",
        score: r.strength_score,
        metrics: { strength: r.strength_score, clarity: r.clarity_score, evidence: r.evidence_score }
      });

      // AI node
      nodes.push({
        id: `ai_${N}`,
        label: r.ai_summary || `AI Counter ${N}`,
        fullText: r.ai_counterargument,
        type: "ai",
        speaker: "ai"
      });

      // Steel man node (if present)
      if (r.steel_man_restatement) {
        nodes.push({
          id: `steel_${N}`,
          label: r.steel_man_summary || `Steel Man ${N}`,
          fullText: r.steel_man_restatement,
          type: "steel_man",
          speaker: "ai"
        });
      }

      // -- Edges logic --
      
      // Connection for round 1
      if (N === 1) {
        links.push({
          source: "user_1",
          target: "topic",
          relation: "supports"
        });
      }

      // If Steel Man exists
      if (r.steel_man_restatement) {
        links.push({
          source: `steel_${N}`,
          target: `user_${N}`,
          relation: "extends"
        });
        links.push({
          source: `ai_${N}`,
          target: `steel_${N}`,
          relation: "attacks/counters"
        });
      } else {
        links.push({
          source: `ai_${N}`,
          target: `user_${N}`,
          relation: "attacks/counters"
        });
      }

      // User argument countering AI's previous argument
      if (N > 1) {
        links.push({
          source: `user_${N}`,
          target: `ai_${N - 1}`,
          relation: r.relationship_to_previous_ai || "attacks/counters"
        });
      }
    });

    // 2. Set up SVG attributes and zoom behaviors
    const svg = svgElement
      .attr("width", "100%")
      .attr("height", "100%")
      .attr("viewBox", `0 0 ${width} ${height}`)
      .attr("style", "max-width: 100%; height: auto;");

    // Add arrow markers for link relations
    const defs = svg.append("defs");
    
    // Helper to add arrowhead markers
    const createMarker = (id, color) => {
      defs.append("marker")
        .attr("id", id)
        .attr("viewBox", "0 -5 10 10")
        .attr("refX", 22) // Offset from node center to avoid marker hidden inside circle
        .attr("refY", 0)
        .attr("markerWidth", 6)
        .attr("markerHeight", 6)
        .attr("orient", "auto")
        .append("path")
        .attr("d", "M0,-5L10,0L0,5")
        .attr("fill", color);
    };

    createMarker("arrow-attacks", "#ef4444"); // Red
    createMarker("arrow-supports", "#10b981"); // Green
    createMarker("arrow-extends", "#3b82f6"); // Blue

    const mainGroup = svg.append("g");

    // Enable zooming
    const zoom = d3.zoom()
      .scaleExtent([0.3, 3])
      .on("zoom", (event) => {
        mainGroup.attr("transform", event.transform);
      });
      
    svg.call(zoom);

    // 3. Set up Force Simulation
    const simulation = d3.forceSimulation(nodes)
      .force("link", d3.forceLink(links).id(d => d.id).distance(120))
      .force("charge", d3.forceManyBody().strength(-200))
      .force("center", d3.forceCenter(width / 2, height / 2))
      .force("collision", d3.forceCollide().radius(40));

    // 4. Render Links (relationships)
    const link = mainGroup.append("g")
      .selectAll("line")
      .data(links)
      .join("line")
      .attr("stroke", d => {
        if (d.relation === "attacks/counters") return "#ef4444"; // red
        if (d.relation === "supports") return "#10b981"; // green
        return "#3b82f6"; // blue (extends)
      })
      .attr("stroke-opacity", 0.6)
      .attr("stroke-width", 2.5)
      .attr("stroke-dasharray", d => d.relation === "extends" ? "4 4" : "none")
      .attr("marker-end", d => {
        if (d.relation === "attacks/counters") return "url(#arrow-attacks)";
        if (d.relation === "supports") return "url(#arrow-supports)";
        return "url(#arrow-extends)";
      });

    // 5. Render Nodes
    const node = mainGroup.append("g")
      .selectAll("g")
      .data(nodes)
      .join("g")
      .attr("class", "cursor-pointer")
      .on("click", (event, d) => {
        setSelectedNode(d);
        event.stopPropagation();
      })
      .call(d3.drag()
        .on("start", dragstarted)
        .on("drag", dragged)
        .on("end", dragended));

    // Draw node circles
    node.append("circle")
      .attr("r", d => d.type === "topic" ? 22 : 16)
      .attr("fill", d => {
        if (d.type === "topic") return "#fbbf24"; // Amber
        if (d.type === "user") return "#6366f1"; // Indigo
        if (d.type === "ai") return "#ec4899"; // Pink
        return "#14b8a6"; // Teal (Steel Man)
      })
      .attr("stroke", d => {
        if (d.type === "user" && d.score) {
          // Glow borders based on argument quality scores
          return d.score >= 8 ? "#34d399" : (d.score >= 5 ? "#fbbf24" : "#f87171");
        }
        return "#1e293b";
      })
      .attr("stroke-width", d => d.type === "user" ? 3 : 1.5)
      .attr("class", "transition-all duration-300 hover:scale-110");

    // Draw icon markers inside nodes for visual interest
    node.append("text")
      .attr("text-anchor", "middle")
      .attr("dy", ".3em")
      .attr("fill", "#ffffff")
      .attr("font-size", d => d.type === "topic" ? "12px" : "10px")
      .attr("font-weight", "bold")
      .style("pointer-events", "none")
      .text(d => {
        if (d.type === "topic") return "🎯";
        if (d.type === "user") return "👤";
        if (d.type === "ai") return "🤖";
        return "🛡️"; // Steel man
      });

    // Draw labels next to nodes
    node.append("text")
      .attr("x", d => d.type === "topic" ? 28 : 22)
      .attr("y", 4)
      .attr("fill", "#cbd5e1")
      .attr("font-size", "11px")
      .attr("font-weight", d => d.type === "topic" ? "bold" : "normal")
      .style("pointer-events", "none")
      .style("font-family", "system-ui")
      .text(d => d.label);

    // 6. Force Simulation Ticks
    simulation.on("tick", () => {
      link
        .attr("x1", d => d.source.x)
        .attr("y1", d => d.source.y)
        .attr("x2", d => d.target.x)
        .attr("y2", d => d.target.y);

      node
        .attr("transform", d => `translate(${d.x}, ${d.y})`);
    });

    // Drag helper functions
    function dragstarted(event, d) {
      if (!event.active) simulation.alphaTarget(0.3).restart();
      d.fx = d.x;
      d.fy = d.y;
    }

    function dragged(event, d) {
      d.fx = event.x;
      d.fy = event.y;
    }

    function dragended(event, d) {
      if (!event.active) simulation.alphaTarget(0);
      d.fx = null;
      d.fy = null;
    }

    // Stop simulation on unmount
    return () => simulation.stop();
  }, [rounds, topic]);

  return (
    <div ref={containerRef} className="w-full h-full relative border border-slate-900 bg-slate-950/40 rounded-2xl overflow-hidden min-h-[400px] flex-1 flex flex-col">
      {/* Legend overlay */}
      <div className="absolute top-4 left-4 bg-slate-950/80 backdrop-blur-md border border-slate-800 p-3.5 rounded-xl text-xs space-y-2 z-10 select-none shadow-md">
        <div className="font-bold text-slate-300 border-b border-slate-900 pb-1.5 mb-1.5 uppercase tracking-wider text-[10px]">Graph Legend</div>
        <div className="flex items-center space-x-2">
          <div className="w-3.5 h-3.5 rounded-full bg-[#fbbf24] flex items-center justify-center text-[8px]">🎯</div>
          <span className="text-slate-400">Topic Node</span>
        </div>
        <div className="flex items-center space-x-2">
          <div className="w-3.5 h-3.5 rounded-full bg-[#6366f1] flex items-center justify-center text-[8px]">👤</div>
          <span className="text-slate-400">User Argument</span>
        </div>
        <div className="flex items-center space-x-2">
          <div className="w-3.5 h-3.5 rounded-full bg-[#ec4899] flex items-center justify-center text-[8px]">🤖</div>
          <span className="text-slate-400">AI Response</span>
        </div>
        <div className="flex items-center space-x-2">
          <div className="w-3.5 h-3.5 rounded-full bg-[#14b8a6] flex items-center justify-center text-[8px]">🛡️</div>
          <span className="text-slate-400">Steel Man Restatement</span>
        </div>
        <div className="border-t border-slate-900 pt-2 mt-2 space-y-1">
          <div className="flex items-center space-x-2">
            <div className="w-6 h-0.5 bg-[#ef4444]" />
            <span className="text-[10px] text-slate-500">Attacks / Counters</span>
          </div>
          <div className="flex items-center space-x-2">
            <div className="w-6 h-0.5 bg-[#10b981]" />
            <span className="text-[10px] text-slate-500">Supports</span>
          </div>
          <div className="flex items-center space-x-2">
            <div className="w-6 h-0.5 border-t border-dashed border-[#3b82f6]" />
            <span className="text-[10px] text-slate-500">Extends</span>
          </div>
        </div>
      </div>

      <div className="absolute top-4 right-4 text-[10px] text-slate-500 font-bold bg-slate-950/50 px-2.5 py-1.5 rounded-lg border border-slate-900 pointer-events-none">
        Drag nodes to position. Scroll to zoom.
      </div>

      {/* SVG Container */}
      <svg ref={svgRef} className="w-full flex-1 min-h-[350px]"></svg>

      {/* Detail overlay drawer */}
      {selectedNode && (
        <div className="absolute bottom-0 inset-x-0 bg-slate-950/95 border-t border-slate-800 p-6 shadow-2xl z-20 max-h-[50%] overflow-y-auto animate-fadeIn flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between border-b border-slate-900 pb-3 mb-4">
              <div className="flex items-center space-x-2">
                <span className={`text-[10px] font-black uppercase px-2.5 py-1 rounded-md border ${
                  selectedNode.type === "topic"
                    ? "bg-amber-500/10 border-amber-500/30 text-amber-400"
                    : selectedNode.type === "user"
                    ? "bg-indigo-500/10 border-indigo-500/30 text-indigo-400"
                    : selectedNode.type === "ai"
                    ? "bg-pink-500/10 border-pink-500/30 text-pink-400"
                    : "bg-teal-500/10 border-teal-500/30 text-teal-400"
                }`}>
                  {selectedNode.type.toUpperCase()}
                </span>
                <span className="text-sm font-extrabold text-slate-200">
                  {selectedNode.label}
                </span>
              </div>
              <button
                onClick={() => setSelectedNode(null)}
                className="text-slate-500 hover:text-slate-300 p-1 bg-slate-900 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-slate-300 text-xs sm:text-sm leading-relaxed mb-4 whitespace-pre-line bg-slate-950 p-4 rounded-xl border border-slate-900/50">
              "{selectedNode.fullText}"
            </p>
          </div>

          {selectedNode.metrics && (
            <div className="border-t border-slate-900 pt-4 flex items-center space-x-6 text-[10px] font-bold">
              <span className="text-slate-500 uppercase">Scores:</span>
              <span className="text-indigo-400">Strength: {selectedNode.metrics.strength}/10</span>
              <span className="text-purple-400">Clarity: {selectedNode.metrics.clarity}/10</span>
              <span className="text-amber-400">Evidence: {selectedNode.metrics.evidence}/10</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
