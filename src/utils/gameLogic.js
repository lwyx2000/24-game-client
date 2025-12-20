// 生成4个随机数 (1-13)
export function generateCards() {
  /** @returns {number[]} */
  const cards = []
  for (let i = 0; i < 4; i++) {
    cards.push(Math.floor(Math.random() * 13) + 1)
  }
  return cards
}

// 24点求解算法 (DFS)
/**
 * @param {number[]} nums
 * @returns {string}
 */
export function solve24(nums) {
  const EPSILON = 0.001
  const ops = ['+', '-', '*', '/']
  let solution = null

  /**
   * @param {number[]} numbers
   * @param {string[]} history
   */
  function helper(numbers, history) {
    if (solution) return
    if (numbers.length === 1) {
      if (Math.abs(numbers[0] - 24) < EPSILON) {
        solution = history[0]
      }
      return
    }

    for (let i = 0; i < numbers.length; i++) {
      for (let j = 0; j < numbers.length; j++) {
        if (i === j) continue

        const a = numbers[i]
        const b = numbers[j]
        const hA = history[i]
        const hB = history[j]

        const nextNumbers = []
        const nextHistory = []
        for (let k = 0; k < numbers.length; k++) {
          if (k !== i && k !== j) {
            nextNumbers.push(numbers[k])
            nextHistory.push(history[k])
          }
        }

        for (let op of ops) {
          if (op === '/' && Math.abs(b) < EPSILON) continue
          if ((op === '+' || op === '*') && i > j) continue

          let res = 0
          if (op === '+') res = a + b
          else if (op === '-') res = a - b
          else if (op === '*') res = a * b
          else if (op === '/') res = a / b

          nextNumbers.push(res)
          nextHistory.push(`(${hA}${op}${hB})`)
          helper(nextNumbers, nextHistory)
          nextNumbers.pop()
          nextHistory.pop()
        }
      }
    }
  }

  const history = nums.map((n) => n.toString())
  helper(nums, history)
  return solution || '本局无解'
}

// 清洗输入（处理中文符号）
/**
 * @param {string} str
 * @returns {string}
 */
function sanitizeInput(str) {
  if (!str) return ''
  return str
    .replace(/（/g, '(')
    .replace(/）/g, ')')
    .replace(/＋/g, '+')
    .replace(/－/g, '-')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/。/g, '.')
    .replace(/\s/g, '')
}

// 验证答案
/**
 * @param {string} expression
 * @param {number[]} targetCards
 * @returns {boolean}
 */
export function validateAnswer(expression, targetCards) {
  try {
    const cleanExp = sanitizeInput(expression)

    // 1. 安全检查
    if (!/^[\d\+\-\*\/\(\)\.]+$/.test(cleanExp)) return false

    // 2. 结果检查
    const result = evaluate(cleanExp)
    if (Math.abs(result - 24) > 0.0001) return false

    // 3. 数字匹配检查
    const expNumbers = cleanExp
      .match(/\d+/g)
      ?.map(Number)
      .sort((a, b) => a - b)
    const targetNumbers = [...targetCards].sort((a, b) => a - b)

    if (!expNumbers || expNumbers.length !== 4) return false
    for (let i = 0; i < 4; i++) {
      if (expNumbers[i] !== targetNumbers[i]) return false
    }

    return true
  } catch {
    return false
  }
}
