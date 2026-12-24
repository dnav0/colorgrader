import { useCallback, useReducer } from "react"
import { NO_ADJUSTMENTS } from "@/lib/color/adjust"
import type { Adjustments } from "@/lib/color/adjust"

export interface Edits {
  /** Null for the original */
  styleId: string | null
  /** Strength of each style, 0-100; 100 unless changed */
  strengths: Record<string, number>
  /** -100 to 100 */
  adjustments: Adjustments
}

interface History {
  past: Edits[]
  present: Edits
  future: Edits[]
  /** What the last change touched, so one drag is one step to undo */
  lastKey: string | null
}

type Action =
  | { type: "change"; edits: Partial<Edits>; key: string }
  | { type: "settle" }
  | { type: "undo" }
  | { type: "redo" }

function reduce(state: History, action: Action): History {
  const { past, present, future } = state
  switch (action.type) {
    case "change": {
      const next = { ...present, ...action.edits }
      return action.key === state.lastKey
        ? { ...state, present: next }
        : { past: [...past, present], present: next, future: [], lastKey: action.key }
    }
    case "settle":
      return { ...state, lastKey: null }
    case "undo":
      return past.length === 0
        ? state
        : { past: past.slice(0, -1), present: past[past.length - 1], future: [present, ...future], lastKey: null }
    case "redo":
      return future.length === 0
        ? state
        : { past: [...past, present], present: future[0], future: future.slice(1), lastKey: null }
  }
}

/** Everything the user has done to the picture, with undo and redo. */
export function useEdits(initialStyleId: string | null) {
  const [history, dispatch] = useReducer(reduce, {
    past: [],
    present: { styleId: initialStyleId, strengths: {}, adjustments: NO_ADJUSTMENTS },
    future: [],
    lastKey: null,
  })
  const { present: edits } = history

  return {
    edits,
    strength: edits.styleId ? (edits.strengths[edits.styleId] ?? 100) : 100,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    undo: useCallback(() => dispatch({ type: "undo" }), []),
    redo: useCallback(() => dispatch({ type: "redo" }), []),
    /** Call when a drag ends */
    settle: useCallback(() => dispatch({ type: "settle" }), []),
    chooseStyle: (styleId: string | null) => {
      if (styleId === edits.styleId) return
      dispatch({ type: "change", edits: { styleId }, key: `style:${styleId}` })
      dispatch({ type: "settle" })
    },
    setStrength: (value: number) => {
      if (!edits.styleId) return
      const strengths = { ...edits.strengths, [edits.styleId]: value }
      dispatch({ type: "change", edits: { strengths }, key: "strength" })
    },
    setAdjustment: (name: keyof Adjustments, value: number) =>
      dispatch({
        type: "change",
        edits: { adjustments: { ...edits.adjustments, [name]: value } },
        key: name,
      }),
    resetAdjustments: () => {
      dispatch({ type: "change", edits: { adjustments: NO_ADJUSTMENTS }, key: "reset" })
      dispatch({ type: "settle" })
    },
  }
}
