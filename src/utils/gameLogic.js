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
  return solution ? simplify(solution) : '本局无解'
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

  // 递归简化：从内到外移除不必要的括号
  const simplifyRecursive = (str) => {
    let changed = true
    let result = str

    while (changed) {
      changed = false
      // 查找所有括号对，从内层开始
      for (let i = 0; i < result.length; i++) {
        if (result[i] === '(') {
          // 找到对应的右括号
          let count = 1
          let j = i + 1
          for (; j < result.length && count > 0; j++) {
            if (result[j] === '(') count++
            else if (result[j] === ')') count--
          }

          if (count === 0) {
            // 找到了一对括号，提取内部内容
            const inner = result.slice(i + 1, j - 1)

            // 检查是否可以移除这层括号
            if (canRemoveParentheses(result, i, j - 1)) {
              // 移除括号
              result = result.slice(0, i) + inner + result.slice(j - 1)
              changed = true
              break // 重新开始扫描
            }
          }
        }
      }
    }

    return result
  }

  // 判断是否可以移除括号
  const canRemoveParentheses = (str, start, end) => {
    const inner = str.slice(start + 1, end)

    // 检查括号内是否包含运算符
    const hasOperator = /[+\-*/]/.test(inner)
    if (!hasOperator) return true // 单个数字，可以移除

    // 获取括号外的左侧字符
    const leftChar = start > 0 ? str[start - 1] : ''
    // 获取括号外的右侧字符
    const rightChar = end < str.length - 1 ? str[end + 1] : ''

    // 获取括号内优先级最低的运算符
    const minPriority = getMinPriority(inner)

    // 左侧是运算符或字符串开头：需要检查
    if (leftChar === '') {
      // 括号在最前面，如果内部优先级 >= 2（乘除），可以移除
      return minPriority >= 2
    }

    // 右侧是运算符或字符串结尾：需要检查
    if (rightChar === '') {
      // 括号在最后面，可以移除
      return true
    }

    // 获取外部运算符的优先级
    const leftPriority = getOperatorPriority(leftChar)
    const rightPriority = getOperatorPriority(rightChar)

    // 如果左侧是运算符且优先级高于内部，需要保留括号
    if (leftPriority !== 0 && leftPriority > minPriority) return false

    // 如果右侧是运算符且优先级高于内部，需要保留括号
    if (rightPriority !== 0 && rightPriority > minPriority) return false

    // 减法右边的括号需要保留（如：8-(3+1) 不能变成 8-3+1）
    if (leftChar === '-' && /[+-]/.test(inner)) return false

    // 除法右边的括号需要保留（如：8/(3+1) 不能变成 8/3+1）
    if (leftChar === '/' && /[+\-*/]/.test(inner)) return false

    return true
  }

  // 获取运算符优先级
  const getOperatorPriority = (op) => {
    if (op === '+') return 1
    if (op === '-') return 1
    if (op === '*') return 2
    if (op === '/') return 2
    return 0
  }

  // 获取表达式中优先级最低的运算符
  const getMinPriority = (str) => {
    let min = 3 // 初始值高于所有运算符
    for (let char of str) {
      const priority = getOperatorPriority(char)
      if (priority > 0 && priority < min) {
        min = priority
      }
    }
    return min
  }

  return simplifyRecursive(expr)
}
