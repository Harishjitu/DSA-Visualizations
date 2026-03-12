import { useState, useEffect, useRef } from 'react';

const COLORS = {
  bg: '#0a0a0f',
  panel: '#11111a',
  border: '#1e1e2e',
  fixed: '#7c3aed',
  fixedBg: '#1e1040',
  remaining: '#0e7490',
  remainingBg: '#082f3e',
  swap: '#f59e0b',
  swapBg: '#2d1d00',
  leaf: '#10b981',
  leafBg: '#052e1c',
  text: '#e2e8f0',
  muted: '#64748b',
  accent: '#a78bfa',
};

// ─── Build steps + tree nodes together ───────────────────────────────────────

function buildAll(nums) {
  const n = nums.length;
  const steps = [];
  const results = [];
  const treeNodes = []; // { id, arr, start, parentId, childIds, pathKey, isLeaf, x, y, edgeLabel }

  // Phase 1: build tree structure + steps simultaneously
  function rec(arr, start, parentId, pathArr) {
    const id = treeNodes.length;
    const pathKey = pathArr.join('-');
    treeNodes.push({
      id,
      arr: [...arr],
      start,
      parentId,
      childIds: [],
      pathKey,
      isLeaf: start === n,
      x: 0,
      y: 0,
      edgeLabel: '',
    });
    if (parentId !== null) treeNodes[parentId].childIds.push(id);

    // visit step
    const visitStepIdx = steps.length;
    steps.push({
      arr: [...arr],
      start,
      loopI: null,
      type: 'visit',
      result: null,
      nodeId: id,
    });

    if (start === n) {
      steps.push({
        arr: [...arr],
        start,
        loopI: null,
        type: 'leaf',
        result: [...arr],
        nodeId: id,
      });
      results.push([...arr]);
      return;
    }

    for (let i = start; i < n; i++) {
      [arr[start], arr[i]] = [arr[i], arr[start]];
      steps.push({
        arr: [...arr],
        start,
        loopI: i,
        type: 'swap',
        swapA: start,
        swapB: i,
        nodeId: id,
      });
      rec(arr, start + 1, id, [...pathArr, i]);
      [arr[start], arr[i]] = [arr[i], arr[start]];
      steps.push({
        arr: [...arr],
        start,
        loopI: i,
        type: 'restore',
        swapA: start,
        swapB: i,
        nodeId: id,
      });
    }
  }

  rec([...nums], 0, null, []);

  // Phase 2: assign x/y positions
  const W = 860,
    H_STEP = 64;

  function leafCount(id) {
    const node = treeNodes[id];
    if (node.childIds.length === 0) return 1;
    return node.childIds.reduce((s, c) => s + leafCount(c), 0);
  }
  const totalLeaves = leafCount(0);

  function assignPos(id, left, right) {
    const node = treeNodes[id];
    node.x = (left + right) / 2;
    node.y = node.start * H_STEP + 36;
    let cursor = left;
    for (const cid of node.childIds) {
      const lc = leafCount(cid);
      const w = (lc / totalLeaves) * W;
      assignPos(cid, cursor, cursor + w);
      cursor += w;
    }
  }
  assignPos(0, 0, W);

  // Add edge labels (which i was swapped to reach child)
  for (const node of treeNodes) {
    if (node.parentId !== null) {
      const parent = treeNodes[node.parentId];
      // the child index in parent.childIds tells us which loop iteration
      const childPos = parent.childIds.indexOf(node.id);
      const loopI = parent.start + childPos;
      node.edgeLabel = `i=${loopI}`;
    }
  }

  return { steps, results, treeNodes };
}

// ─── ArrayDisplay ─────────────────────────────────────────────────────────────
function ArrayDisplay({ arr, start, swapA, swapB, type }) {
  return (
    <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
      {arr.map((num, i) => {
        let bg = i < start ? COLORS.fixedBg : COLORS.remainingBg;
        let border = i < start ? COLORS.fixed : COLORS.remaining;
        let color = i < start ? COLORS.accent : '#67e8f9';
        if (
          (type === 'swap' || type === 'restore') &&
          (i === swapA || i === swapB)
        ) {
          bg = COLORS.swapBg;
          border = COLORS.swap;
          color = COLORS.swap;
        }
        // self-swap: add extra ring so single-cell highlight is obvious
        const isSelf = swapA === swapB && i === swapA;
        if (type === 'leaf') {
          bg = COLORS.leafBg;
          border = COLORS.leaf;
          color = COLORS.leaf;
        }
        return (
          <div
            key={i}
            style={{
              width: 38,
              height: 38,
              borderRadius: 6,
              border: `${isSelf ? '2.5px' : '1.5px'} solid ${border}`,
              background: bg,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 14,
              fontWeight: 700,
              color,
              fontFamily: "'JetBrains Mono', monospace",
              transition: 'all 0.2s',
              boxShadow: isSelf
                ? `0 0 0 3px ${COLORS.swap}55, 0 0 12px ${COLORS.swap}44`
                : 'none',
            }}
          >
            {num}
          </div>
        );
      })}
    </div>
  );
}

// ─── StepPanel ────────────────────────────────────────────────────────────────
function StepPanel({ step, stepIdx, total }) {
  if (!step) return null;
  const { arr, start, type, swapA, swapB, result } = step;
  const isSelfSwap = swapA === swapB;
  const labels = {
    visit: { label: 'VISIT NODE', color: COLORS.accent },
    swap: {
      label: isSelfSwap ? 'SWAP — no-op (i = start)' : 'SWAP',
      color: COLORS.swap,
    },
    restore: {
      label: isSelfSwap ? 'RESTORE — no-op' : 'RESTORE',
      color: COLORS.muted,
    },
    leaf: { label: 'PERMUTATION FOUND', color: COLORS.leaf },
  };
  const { label, color } = labels[type] || {};
  return (
    <div
      style={{
        background: COLORS.panel,
        border: `1px solid ${COLORS.border}`,
        borderRadius: 12,
        padding: '16px 20px',
        height: 170,
        boxSizing: 'border-box',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          marginBottom: 14,
        }}
      >
        <div
          style={{
            fontSize: 11,
            fontWeight: 700,
            letterSpacing: '0.15em',
            color,
            fontFamily: 'monospace',
            padding: '3px 10px',
            borderRadius: 4,
            background: `${color}18`,
            border: `1px solid ${color}40`,
            width: 190,
            textAlign: 'center',
          }}
        >
          {label}
        </div>
        <div
          style={{ fontSize: 11, color: COLORS.muted, fontFamily: 'monospace' }}
        >
          step {stepIdx + 1} / {total}
        </div>
      </div>
      <ArrayDisplay
        arr={arr}
        start={start}
        swapA={swapA}
        swapB={swapB}
        type={type}
      />
      <div
        style={{
          marginTop: 12,
          fontSize: 11,
          color: COLORS.muted,
          fontFamily: 'monospace',
          lineHeight: 1.8,
          height: 22,
          overflow: 'hidden',
        }}
      >
        {type === 'visit' && (
          <span>
            Deciding what goes in slot{' '}
            <span style={{ color: COLORS.accent }}>index {start}</span>. Trying
            all elements from {start} onward.
          </span>
        )}
        {type === 'swap' && (
          <span>
            swap(nums[<span style={{ color: COLORS.swap }}>{swapA}</span>],
            nums[<span style={{ color: COLORS.swap }}>{swapB}</span>]) — placing{' '}
            <span style={{ color: COLORS.swap }}>{arr[start]}</span> into slot{' '}
            {start}.
          </span>
        )}
        {type === 'restore' && (
          <span>
            swap back nums[<span style={{ color: COLORS.swap }}>{swapA}</span>
            ]↔nums[<span style={{ color: COLORS.swap }}>{swapB}</span>]
            {swapA === swapB
              ? ' — no-op (i=start), array unchanged but restore still executes'
              : ' — undone, trying next candidate'}
            .
          </span>
        )}
        {type === 'leaf' && (
          <span style={{ color: COLORS.leaf }}>
            All slots filled → <strong>[{result?.join(', ')}]</strong> recorded.
          </span>
        )}
      </div>
    </div>
  );
}

// ─── Code Panel ───────────────────────────────────────────────────────────────
const CODE_LINES = [
  { text: 'void backtrack(vector<int>& nums, int start, ...) {', key: 'fn' },
  { text: '  if (start == nums.size()) {', key: 'base_check' },
  { text: '    ans.push_back(nums);', key: 'leaf' },
  { text: '    return;', key: 'leaf' },
  { text: '  }', key: null },
  { text: '  for (int i = start; i < nums.size(); i++) {', key: 'loop' },
  { text: '    swap(nums[start], nums[i]);', key: 'swap' },
  { text: '    backtrack(nums, start + 1, ans);', key: 'recurse' },
  { text: '    swap(nums[start], nums[i]); // restore', key: 'restore' },
  { text: '  }', key: null },
  { text: '}', key: null },
];
const TYPE_TO_KEYS = {
  visit: ['base_check', 'loop'],
  swap: ['swap'],
  restore: ['restore'],
  leaf: ['leaf'],
};

function CodePanel({ step }) {
  const activeKeys = TYPE_TO_KEYS[step?.type] || [];
  const loopI = step?.loopI;
  const start = step?.start;
  return (
    <div
      style={{
        background: COLORS.panel,
        border: `1px solid ${COLORS.border}`,
        borderRadius: 12,
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          padding: '10px 16px',
          borderBottom: `1px solid ${COLORS.border}`,
          fontSize: 10,
          letterSpacing: '0.15em',
          color: COLORS.muted,
          display: 'flex',
          justifyContent: 'space-between',
        }}
      >
        <span>SWAP VERSION</span>
        <span style={{ color: COLORS.accent }}>C++</span>
      </div>
      <div style={{ padding: '12px 0' }}>
        {CODE_LINES.map((line, i) => {
          const active = activeKeys.includes(line.key);
          // inline substitution for loop line
          let display = line.text;
          if (line.key === 'loop' && loopI !== null && start !== null) {
            display = `  for (int i = ${start}; i < nums.size(); i++) {  // i=${loopI}`;
          }
          if (line.key === 'swap' && loopI !== null) {
            display = `    swap(nums[${start}], nums[${loopI}]);`;
          }
          if (line.key === 'restore' && loopI !== null) {
            display = `    swap(nums[${start}], nums[${loopI}]); // restore`;
          }
          return (
            <div
              key={i}
              style={{
                display: 'flex',
                alignItems: 'center',
                padding: '2px 14px',
                background: active ? `${COLORS.accent}14` : 'transparent',
                borderLeft: active
                  ? `2px solid ${COLORS.accent}`
                  : '2px solid transparent',
                transition: 'all 0.15s',
              }}
            >
              <span
                style={{
                  fontSize: 10,
                  color: COLORS.muted,
                  width: 16,
                  textAlign: 'right',
                  marginRight: 10,
                  flexShrink: 0,
                }}
              >
                {i + 1}
              </span>
              <span
                style={{
                  fontSize: 11,
                  fontFamily: "'JetBrains Mono', monospace",
                  color: active ? COLORS.accent : COLORS.muted,
                  whiteSpace: 'pre',
                  fontWeight: active ? 700 : 400,
                }}
              >
                {display}
              </span>
            </div>
          );
        })}
      </div>
      {/* Variable state box */}
      <div
        style={{
          margin: '0 14px 14px',
          padding: '10px 12px',
          background: '#0d0d18',
          borderRadius: 8,
          border: `1px solid ${COLORS.border}`,
        }}
      >
        <div
          style={{
            fontSize: 9,
            color: COLORS.muted,
            marginBottom: 6,
            letterSpacing: '0.1em',
          }}
        >
          VARIABLES
        </div>
        <div
          style={{
            fontFamily: 'monospace',
            fontSize: 12,
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
          }}
        >
          <div>
            <span style={{ color: COLORS.muted }}>start = </span>
            <span style={{ color: COLORS.accent, fontWeight: 700 }}>
              {start ?? '—'}
            </span>
          </div>
          <div>
            <span style={{ color: COLORS.muted }}> i = </span>
            <span style={{ color: COLORS.swap, fontWeight: 700 }}>
              {loopI !== null && loopI !== undefined ? loopI : '—'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Index Tracker ────────────────────────────────────────────────────────────
function IndexTracker({ label, value, n, color, nullLabel }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <span
        style={{
          fontSize: 11,
          color: COLORS.muted,
          fontFamily: 'monospace',
          minWidth: 52,
        }}
      >
        {label} =
      </span>
      <div style={{ display: 'flex', gap: 4 }}>
        {Array.from({ length: n }).map((_, idx) => {
          const active = value !== null && value !== undefined && idx === value;
          return (
            <div
              key={idx}
              style={{
                width: 32,
                height: 32,
                borderRadius: 6,
                border: `2px solid ${active ? color : COLORS.border}`,
                background: active ? `${color}22` : 'transparent',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 13,
                fontWeight: 700,
                color: active ? color : COLORS.muted,
                fontFamily: 'monospace',
                transition: 'all 0.15s',
                boxShadow: active ? `0 0 8px ${color}55` : 'none',
              }}
            >
              {idx}
            </div>
          );
        })}
        {(value === null || value === undefined) && (
          <div
            style={{
              padding: '0 10px',
              height: 32,
              borderRadius: 6,
              border: `1.5px solid ${COLORS.border}`,
              display: 'flex',
              alignItems: 'center',
              fontSize: 11,
              color: COLORS.muted,
              fontFamily: 'monospace',
            }}
          >
            {nullLabel}
          </div>
        )}
        {value === n && (
          <div
            style={{
              padding: '0 10px',
              height: 32,
              borderRadius: 6,
              border: `1.5px solid ${COLORS.leaf}`,
              background: `${COLORS.leaf}20`,
              display: 'flex',
              alignItems: 'center',
              fontSize: 11,
              color: COLORS.leaf,
              fontWeight: 700,
              fontFamily: 'monospace',
            }}
          >
            = n → base case
          </div>
        )}
      </div>
    </div>
  );
}

function StartTracker({ step, n }) {
  if (!step) return null;
  const { start, loopI, type } = step;
  return (
    <div
      style={{
        padding: '12px 16px',
        background: COLORS.panel,
        border: `1px solid ${COLORS.border}`,
        borderRadius: 8,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        height: 155,
        boxSizing: 'border-box',
        overflow: 'hidden',
      }}
    >
      <IndexTracker
        label="start"
        value={start <= n - 1 ? start : n}
        n={n}
        color={COLORS.accent}
        nullLabel="—"
      />
      <div style={{ height: 1, background: COLORS.border, flexShrink: 0 }} />
      <IndexTracker
        label="    i"
        value={loopI}
        n={n}
        color={COLORS.swap}
        nullLabel={
          type === 'visit'
            ? 'entering loop...'
            : type === 'leaf'
            ? 'base case'
            : '—'
        }
      />
      <div
        style={{
          fontSize: 11,
          color: COLORS.muted,
          fontFamily: 'monospace',
          height: 18,
          overflow: 'hidden',
        }}
      >
        {loopI !== null && loopI !== undefined ? (
          <span>
            for loop: candidates{' '}
            <span style={{ color: COLORS.accent }}>start={start}</span> …{' '}
            {n - 1}, currently{' '}
            <span style={{ color: COLORS.swap }}>i={loopI}</span>
          </span>
        ) : (
          <span style={{ color: 'transparent' }}>placeholder</span>
        )}
      </div>
    </div>
  );
}

// ─── Tree Panel ───────────────────────────────────────────────────────────────
function TreePanel({ treeNodes, activeNodeId, visitedNodeIds }) {
  if (!treeNodes || treeNodes.length === 0) return null;

  const W = 860;
  const maxDepth = Math.max(...treeNodes.map((n) => n.start));
  const H = maxDepth * 64 + 80;

  const NODE_R = treeNodes.length > 30 ? 14 : 18;
  const FONT = treeNodes.length > 30 ? 8 : 10;

  return (
    <div
      style={{
        background: COLORS.panel,
        border: `1px solid ${COLORS.border}`,
        borderRadius: 12,
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          padding: '10px 16px',
          borderBottom: `1px solid ${COLORS.border}`,
          fontSize: 10,
          letterSpacing: '0.15em',
          color: COLORS.muted,
          display: 'flex',
          justifyContent: 'space-between',
        }}
      >
        <span>RECURSION TREE</span>
        <div style={{ display: 'flex', gap: 14 }}>
          {[
            { color: COLORS.accent, label: 'active' },
            { color: '#334155', label: 'visited' },
            { color: COLORS.leaf, label: 'leaf' },
            { color: COLORS.border, label: 'pending' },
          ].map(({ color, label }) => (
            <div
              key={label}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 4,
                fontSize: 10,
                color: COLORS.muted,
              }}
            >
              <div
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  background: color,
                  border: `1px solid ${color}`,
                }}
              />
              {label}
            </div>
          ))}
        </div>
      </div>
      <div style={{ overflowX: 'auto' }}>
        <svg width={W} height={H} style={{ display: 'block' }}>
          {/* Edges */}
          {treeNodes.map((node) => {
            if (node.parentId === null) return null;
            const parent = treeNodes[node.parentId];
            const visited = visitedNodeIds.has(node.id);
            const isActive = node.id === activeNodeId;
            const parentIsActive = node.parentId === activeNodeId;
            const edgeActive = isActive || parentIsActive;
            return (
              <g key={`edge-${node.id}`}>
                <line
                  x1={parent.x}
                  y1={parent.y}
                  x2={node.x}
                  y2={node.y}
                  stroke={
                    edgeActive
                      ? COLORS.accent
                      : visited
                      ? '#1e2a3a'
                      : COLORS.border
                  }
                  strokeWidth={edgeActive ? 2 : 1}
                  strokeDasharray={
                    edgeActive ? 'none' : visited ? 'none' : '3,3'
                  }
                />
                {/* Edge label */}
                <text
                  x={(parent.x + node.x) / 2 + 6}
                  y={(parent.y + node.y) / 2}
                  fill={edgeActive ? COLORS.swap : COLORS.muted}
                  fontSize={FONT - 1}
                  fontFamily="monospace"
                  textAnchor="middle"
                  dominantBaseline="middle"
                >
                  {node.edgeLabel}
                </text>
              </g>
            );
          })}

          {/* Nodes */}
          {treeNodes.map((node) => {
            const isActive = node.id === activeNodeId;
            const isVisited = visitedNodeIds.has(node.id);
            const isLeaf = node.isLeaf;

            let fill = COLORS.bg;
            let stroke = COLORS.border;
            let labelColor = COLORS.muted;

            if (isActive) {
              fill = `${COLORS.accent}30`;
              stroke = COLORS.accent;
              labelColor = COLORS.accent;
            } else if (isLeaf && isVisited) {
              fill = `${COLORS.leaf}22`;
              stroke = COLORS.leaf;
              labelColor = COLORS.leaf;
            } else if (isVisited) {
              fill = '#0f1a26';
              stroke = '#1e3a5f';
              labelColor = '#3b82f6';
            }

            const label = isLeaf
              ? `[${node.arr.join(',')}]`
              : node.arr.slice(0, node.start).join(',') || '·';

            return (
              <g key={`node-${node.id}`}>
                <circle
                  cx={node.x}
                  cy={node.y}
                  r={NODE_R}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={isActive ? 2.5 : 1.5}
                  style={{
                    filter: isActive
                      ? `drop-shadow(0 0 6px ${COLORS.accent})`
                      : 'none',
                    transition: 'all 0.2s',
                  }}
                />
                <text
                  x={node.x}
                  y={node.y}
                  fill={labelColor}
                  fontSize={FONT}
                  fontFamily="monospace"
                  fontWeight={isActive ? 700 : 400}
                  textAnchor="middle"
                  dominantBaseline="middle"
                >
                  {label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

// ─── App ──────────────────────────────────────────────────────────────────────
const btnStyle = {
  padding: '7px 14px',
  borderRadius: 6,
  border: `1px solid ${COLORS.border}`,
  color: COLORS.text,
  fontSize: 12,
  cursor: 'pointer',
  fontFamily: "'JetBrains Mono', monospace",
  transition: 'opacity 0.15s',
};

export default function App() {
  const [input, setInput] = useState('1,2,3');
  const [stepIdx, setStepIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(600);
  const [data, setData] = useState(null);
  const intervalRef = useRef(null);

  useEffect(() => {
    try {
      const nums = input
        .split(',')
        .map((s) => parseInt(s.trim()))
        .filter((n) => !isNaN(n));
      if (nums.length >= 1 && nums.length <= 4) {
        setData(buildAll(nums));
        setStepIdx(0);
        setPlaying(false);
      }
    } catch {}
  }, [input]);

  useEffect(() => {
    if (playing && data) {
      intervalRef.current = setInterval(() => {
        setStepIdx((prev) => {
          if (prev >= data.steps.length - 1) {
            setPlaying(false);
            return prev;
          }
          return prev + 1;
        });
      }, speed);
    }
    return () => clearInterval(intervalRef.current);
  }, [playing, speed, data]);

  const steps = data?.steps || [];
  const results = data?.results || [];
  const treeNodes = data?.treeNodes || [];
  const currentStep = steps[stepIdx];
  const n = treeNodes[0]?.arr.length || 0;

  // Which tree node is active right now
  const activeNodeId = currentStep?.nodeId ?? null;

  // Which nodes have been visited so far (any step up to current)
  const visitedNodeIds = new Set(
    steps
      .slice(0, stepIdx + 1)
      .map((s) => s.nodeId)
      .filter((id) => id !== undefined && id !== null)
  );

  const foundSoFar = steps
    .slice(0, stepIdx + 1)
    .filter((s) => s.type === 'leaf')
    .map((s) => s.result);

  return (
    <div
      style={{
        minHeight: '100vh',
        background: COLORS.bg,
        color: COLORS.text,
        fontFamily: "'JetBrains Mono', monospace",
        padding: '20px',
        maxWidth: 1100,
        margin: '0 auto',
      }}
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;700&family=Syne:wght@700;800&display=swap');
        ::-webkit-scrollbar{width:4px} ::-webkit-scrollbar-track{background:#0a0a0f} ::-webkit-scrollbar-thumb{background:#1e1e2e;border-radius:4px}
        button:hover{opacity:0.85} input:focus{outline:none;border-color:#7c3aed!important}
      `}</style>

      {/* Header */}
      <div
        style={{
          marginBottom: 18,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div>
          <div
            style={{
              fontSize: 10,
              letterSpacing: '0.2em',
              color: COLORS.muted,
              marginBottom: 4,
            }}
          >
            BACKTRACKING VISUALIZER
          </div>
          <h1
            style={{
              fontSize: 22,
              fontFamily: "'Syne', sans-serif",
              fontWeight: 800,
              margin: 0,
              color: '#fff',
              letterSpacing: '-0.02em',
            }}
          >
            Permutations via Swap
          </h1>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <span style={{ fontSize: 11, color: COLORS.muted }}>nums =</span>
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            style={{
              background: COLORS.panel,
              border: `1px solid ${COLORS.border}`,
              borderRadius: 6,
              color: COLORS.text,
              padding: '7px 12px',
              fontSize: 13,
              fontFamily: "'JetBrains Mono', monospace",
              width: 110,
              transition: 'border-color 0.2s',
            }}
            placeholder="1,2,3"
          />
          <span style={{ fontSize: 10, color: COLORS.muted }}>max 4</span>
        </div>
      </div>

      {/* Top: left panel + code */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 300px',
          gap: 14,
          alignItems: 'start',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <StartTracker step={currentStep} n={n} />
          <StepPanel
            step={currentStep}
            stepIdx={stepIdx}
            total={steps.length}
          />

          {/* Controls */}
          <div
            style={{
              display: 'flex',
              gap: 8,
              alignItems: 'center',
              flexWrap: 'wrap',
            }}
          >
            <button
              onClick={() => {
                setStepIdx(0);
                setPlaying(false);
              }}
              style={{ ...btnStyle, background: COLORS.panel }}
            >
              ⏮
            </button>
            <button
              onClick={() => setStepIdx((s) => Math.max(0, s - 1))}
              style={{ ...btnStyle, background: COLORS.panel }}
            >
              ◀
            </button>
            <button
              onClick={() => {
                if (stepIdx >= steps.length - 1) setStepIdx(0);
                setPlaying((p) => !p);
              }}
              style={{
                ...btnStyle,
                background: playing ? '#7c3aed' : COLORS.panel,
                minWidth: 72,
              }}
            >
              {playing ? '⏸ Pause' : '▶ Play'}
            </button>
            <button
              onClick={() =>
                setStepIdx((s) => Math.min(steps.length - 1, s + 1))
              }
              style={{ ...btnStyle, background: COLORS.panel }}
            >
              ▶
            </button>
            <button
              onClick={() => {
                setStepIdx(steps.length - 1);
                setPlaying(false);
              }}
              style={{ ...btnStyle, background: COLORS.panel }}
            >
              ⏭
            </button>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                marginLeft: 4,
              }}
            >
              <span style={{ fontSize: 10, color: COLORS.muted }}>Speed</span>
              {[800, 500, 250].map((s) => (
                <button
                  key={s}
                  onClick={() => setSpeed(s)}
                  style={{
                    ...btnStyle,
                    background: speed === s ? '#1e1040' : COLORS.panel,
                    border: `1px solid ${
                      speed === s ? COLORS.fixed : COLORS.border
                    }`,
                    color: speed === s ? COLORS.accent : COLORS.muted,
                    fontSize: 10,
                  }}
                >
                  {s === 800 ? '1×' : s === 500 ? '1.5×' : '3×'}
                </button>
              ))}
            </div>
          </div>

          {/* Progress */}
          <div
            style={{
              height: 3,
              background: COLORS.border,
              borderRadius: 2,
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                height: '100%',
                width: `${((stepIdx + 1) / steps.length) * 100}%`,
                background: `linear-gradient(90deg,${COLORS.fixed},${COLORS.accent})`,
                transition: 'width 0.15s',
                borderRadius: 2,
              }}
            />
          </div>

          {/* Results */}
          <div
            style={{
              padding: '14px 18px',
              background: COLORS.panel,
              border: `1px solid ${COLORS.border}`,
              borderRadius: 10,
            }}
          >
            <div
              style={{
                fontSize: 10,
                letterSpacing: '0.15em',
                color: COLORS.muted,
                marginBottom: 10,
              }}
            >
              PERMUTATIONS — {foundSoFar.length} / {results.length}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {results.map((r, i) => {
                const found = i < foundSoFar.length;
                return (
                  <div
                    key={i}
                    style={{
                      padding: '4px 10px',
                      borderRadius: 5,
                      border: `1px solid ${
                        found ? COLORS.leaf : COLORS.border
                      }`,
                      background: found ? COLORS.leafBg : 'transparent',
                      color: found ? COLORS.leaf : COLORS.muted,
                      fontSize: 11,
                      fontFamily: 'monospace',
                      transition: 'all 0.3s',
                    }}
                  >
                    [{r.join(',')}]
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <CodePanel step={currentStep} />
      </div>

      {/* Tree — full width below */}
      <div style={{ marginTop: 14 }}>
        <TreePanel
          treeNodes={treeNodes}
          activeNodeId={activeNodeId}
          visitedNodeIds={visitedNodeIds}
        />
      </div>
    </div>
  );
}
