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
    // 1. 安全性检查：只允许数字和运算符
    if (/[^0-9+\-*/().\s]/.test(expression)) return false

    // 2. 提取表达式中的所有数字
    const numbersInExpr = expression.match(/\d+/g).map(Number).sort()
    const targetCards = [...cards].sort()

    // 3. 校验数字是否与牌面完全一致 (数量和数值)
    if (JSON.stringify(numbersInExpr) !== JSON.stringify(targetCards)) return false

    // 4. 计算结果 (将 * 换成 *，/ 换成 / 以防万一，但正则已经处理过)
    // 使用 Function 替代 eval 更安全一点点
    const result = new Function(`return ${expression}`)()

    // 5. 浮点数精度处理：判断是否接近 24
    return Math.abs(result - 24) < 1e-6
  } catch (e) {
    return false
  }
}

const simplify = (expr) => {
  if (typeof expr !== 'string') return expr
  // 如果最外层被括号包裹，且移除后依然是合法表达式，则移除
  if (expr.startsWith('(') && expr.endsWith(')')) {
    let count = 0
    for (let i = 0; i < expr.length - 1; i++) {
      if (expr[i] === '(') count++
      if (expr[i] === ')') count--
      if (count === 0) return expr // 说明中间已经闭合了，不能删
    }
    return simplify(expr.slice(1, -1))
  }
  return expr
}
