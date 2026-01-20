import { useState, useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { callAIAgent } from '@/utils/aiAgent'
import type { NormalizedAgentResponse } from '@/utils/aiAgent'
import {
  Send,
  Plus,
  ChevronDown,
  ChevronUp,
  Copy,
  FileText,
  Loader2,
  CheckCircle,
  XCircle,
} from 'lucide-react'
import { cn } from '@/lib/utils'

// Agent ID from PRD
const AGENT_ID = '696f60f83bd35d7a6606bb4a'

// TypeScript interfaces from actual test response
interface SourceItem {
  document_name?: string
  excerpt?: string
  page?: number
  relevance?: number
  [key: string]: any
}

interface AgentResult {
  answer: string
  sources: SourceItem[]
  summary: string
  steps: string[]
  comparison: Record<string, any>
  follow_up_suggestions: string[]
}

interface Message {
  id: string
  role: 'user' | 'agent'
  content: string
  agentData?: AgentResult
  timestamp: Date
}

// Example questions from PRD
const EXAMPLE_QUESTIONS = [
  "What's our vacation policy?",
  "Explain the expense process",
  "Compare remote vs hybrid policies",
  "Guide me through onboarding"
]

// Pre-populated example conversations from PRD
const SAMPLE_CONVERSATIONS: Message[] = [
  {
    id: '1',
    role: 'user',
    content: "What's our vacation policy?",
    timestamp: new Date(Date.now() - 120000)
  },
  {
    id: '2',
    role: 'agent',
    content: 'Our vacation policy provides full-time employees with 15 days of paid time off (PTO) annually, increasing to 20 days after 3 years of service. PTO accrues monthly and can be carried over up to 5 days into the next year. Requests should be submitted at least 2 weeks in advance through the HR portal.',
    agentData: {
      answer: 'Our vacation policy provides full-time employees with 15 days of paid time off (PTO) annually, increasing to 20 days after 3 years of service. PTO accrues monthly and can be carried over up to 5 days into the next year. Requests should be submitted at least 2 weeks in advance through the HR portal.',
      sources: [
        {
          document_name: 'Employee_Handbook_2024.pdf',
          excerpt: 'Section 4.2: Paid Time Off - Full-time employees receive 15 days annually...',
          page: 12
        },
        {
          document_name: 'PTO_Policy_Update.docx',
          excerpt: 'Effective January 2024: PTO carryover limit increased to 5 days...',
          page: 1
        }
      ],
      summary: '15 days PTO annually, increases to 20 days after 3 years, up to 5 days carryover.',
      steps: [],
      comparison: {},
      follow_up_suggestions: [
        'How do I request time off?',
        'What holidays are observed?',
        'Can I donate PTO to colleagues?'
      ]
    },
    timestamp: new Date(Date.now() - 100000)
  },
  {
    id: '3',
    role: 'user',
    content: 'Explain the expense process',
    timestamp: new Date(Date.now() - 80000)
  },
  {
    id: '4',
    role: 'agent',
    content: 'Our expense reimbursement process is straightforward and typically takes 5-7 business days. Here\'s how to submit expenses:\n\n1. Gather receipts and documentation\n2. Log into the expense portal at expenses.company.com\n3. Create a new expense report and categorize each item\n4. Upload receipt images or PDFs\n5. Submit for manager approval\n6. Reimbursement is processed via direct deposit\n\nAll expenses must be submitted within 30 days of the transaction date.',
    agentData: {
      answer: 'Our expense reimbursement process is straightforward and typically takes 5-7 business days.',
      sources: [
        {
          document_name: 'Expense_Reimbursement_Guide.pdf',
          excerpt: 'Submit expenses within 30 days via the online portal...',
          page: 3
        }
      ],
      summary: 'Submit expenses online within 30 days, get reimbursed in 5-7 business days.',
      steps: [
        'Gather receipts and documentation',
        'Log into the expense portal at expenses.company.com',
        'Create a new expense report and categorize each item',
        'Upload receipt images or PDFs',
        'Submit for manager approval',
        'Reimbursement is processed via direct deposit'
      ],
      comparison: {},
      follow_up_suggestions: [
        'What expenses are eligible?',
        'Is there a spending limit?',
        'How do I track my submissions?'
      ]
    },
    timestamp: new Date(Date.now() - 60000)
  }
]

// Components defined outside Home() to prevent re-creation
function WelcomeSection({ onQuestionClick }: { onQuestionClick: (q: string) => void }) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center p-8">
      <div className="max-w-2xl w-full text-center space-y-6">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold text-gray-900">Welcome to Knowledge Base Assistant</h1>
          <p className="text-gray-600">Ask me anything about company policies, procedures, and guidelines</p>
        </div>

        <div className="space-y-3">
          <p className="text-sm font-medium text-gray-700">Try asking:</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {EXAMPLE_QUESTIONS.map((question, idx) => (
              <button
                key={idx}
                onClick={() => onQuestionClick(question)}
                className="px-4 py-3 rounded-lg border-2 border-blue-200 bg-white text-sm text-gray-700 hover:border-blue-500 hover:bg-blue-50 transition-all duration-200"
              >
                {question}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

function TypingIndicator() {
  return (
    <div className="flex items-start gap-3 mb-4">
      <div className="flex-shrink-0 w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center">
        <FileText className="h-4 w-4 text-blue-600" />
      </div>
      <div className="max-w-[80%] bg-white border border-gray-200 rounded-xl px-4 py-3">
        <div className="flex items-center gap-1">
          <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
          <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
          <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
        </div>
      </div>
    </div>
  )
}

function SourcesSection({ sources }: { sources: SourceItem[] }) {
  const [isOpen, setIsOpen] = useState(false)

  if (!sources || sources.length === 0) return null

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen} className="mt-3">
      <CollapsibleTrigger asChild>
        <button className="flex items-center gap-2 text-sm text-blue-600 hover:text-blue-700 font-medium">
          {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          Sources ({sources.length})
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent className="mt-2 space-y-2">
        {sources.map((source, idx) => (
          <div key={idx} className="p-3 bg-gray-50 rounded-lg border border-gray-200">
            <div className="flex items-start gap-2">
              <FileText className="h-4 w-4 text-gray-500 flex-shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate">
                  {source.document_name || `Source ${idx + 1}`}
                </p>
                {source.excerpt && (
                  <p className="text-xs text-gray-600 mt-1 line-clamp-2">{source.excerpt}</p>
                )}
                {source.page && (
                  <p className="text-xs text-gray-500 mt-1">Page {source.page}</p>
                )}
              </div>
            </div>
          </div>
        ))}
      </CollapsibleContent>
    </Collapsible>
  )
}

function MessageBubble({ message, onCopy, onQuestionClick }: {
  message: Message
  onCopy: (text: string) => void
  onQuestionClick: (q: string) => void
}) {
  const isUser = message.role === 'user'

  return (
    <div className={cn('flex mb-4', isUser ? 'justify-end' : 'justify-start')}>
      <div className={cn('flex gap-3 max-w-[80%]', isUser ? 'flex-row-reverse' : 'flex-row')}>
        {/* Avatar */}
        <div className={cn(
          'flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center',
          isUser ? 'bg-blue-600' : 'bg-blue-100'
        )}>
          {isUser ? (
            <div className="text-white text-sm font-semibold">U</div>
          ) : (
            <FileText className="h-4 w-4 text-blue-600" />
          )}
        </div>

        {/* Message Content */}
        <div className={cn(
          'rounded-xl px-4 py-3 group relative',
          isUser
            ? 'bg-blue-600 text-white'
            : 'bg-white border border-gray-200'
        )}>
          <div className={cn('text-sm whitespace-pre-wrap', isUser ? 'text-white' : 'text-gray-900')}>
            {message.content}
          </div>

          {/* Agent-specific content */}
          {!isUser && message.agentData && (
            <>
              {/* Steps */}
              {message.agentData.steps && message.agentData.steps.length > 0 && (
                <div className="mt-3 space-y-2">
                  {message.agentData.steps.map((step, idx) => (
                    <div key={idx} className="flex items-start gap-2">
                      <Badge variant="outline" className="flex-shrink-0 mt-0.5">
                        {idx + 1}
                      </Badge>
                      <p className="text-sm text-gray-700">{step}</p>
                    </div>
                  ))}
                </div>
              )}

              {/* Sources */}
              <SourcesSection sources={message.agentData.sources} />

              {/* Follow-up suggestions */}
              {message.agentData.follow_up_suggestions && message.agentData.follow_up_suggestions.length > 0 && (
                <div className="mt-3 space-y-2">
                  <p className="text-xs font-medium text-gray-500">Follow-up questions:</p>
                  <div className="flex flex-wrap gap-2">
                    {message.agentData.follow_up_suggestions.map((suggestion, idx) => (
                      <button
                        key={idx}
                        onClick={() => onQuestionClick(suggestion)}
                        className="px-3 py-1.5 text-xs bg-blue-50 text-blue-700 rounded-full border border-blue-200 hover:bg-blue-100 transition-colors"
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Copy button */}
              <button
                onClick={() => onCopy(message.content)}
                className="absolute top-2 right-2 p-1.5 rounded-md bg-gray-100 hover:bg-gray-200 opacity-0 group-hover:opacity-100 transition-opacity"
                title="Copy response"
              >
                <Copy className="h-3 w-3 text-gray-600" />
              </button>
            </>
          )}

          {/* Timestamp */}
          <p className={cn('text-xs mt-2', isUser ? 'text-blue-100' : 'text-gray-500')}>
            {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </p>
        </div>
      </div>
    </div>
  )
}

export default function Home() {
  const [messages, setMessages] = useState<Message[]>(SAMPLE_CONVERSATIONS)
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [sessionId] = useState(() => `session-${Date.now()}`)
  const scrollAreaRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    if (scrollAreaRef.current) {
      const scrollContainer = scrollAreaRef.current.querySelector('[data-radix-scroll-area-viewport]')
      if (scrollContainer) {
        scrollContainer.scrollTop = scrollContainer.scrollHeight
      }
    }
  }, [messages, isLoading])

  const handleSend = async (messageText?: string) => {
    const textToSend = messageText || input.trim()
    if (!textToSend || isLoading) return

    // Clear input
    setInput('')

    // Add user message
    const userMessage: Message = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: textToSend,
      timestamp: new Date()
    }
    setMessages(prev => [...prev, userMessage])

    // Show typing indicator
    setIsLoading(true)

    try {
      // Call agent with session continuity
      const result = await callAIAgent(textToSend, AGENT_ID, { session_id: sessionId })

      if (result.success && result.response.status === 'success') {
        const agentData = result.response.result as AgentResult

        // Add agent message
        const agentMessage: Message = {
          id: `agent-${Date.now()}`,
          role: 'agent',
          content: agentData.answer || 'I apologize, but I could not generate a response.',
          agentData: agentData,
          timestamp: new Date()
        }
        setMessages(prev => [...prev, agentMessage])
      } else {
        // Error response
        const errorMessage: Message = {
          id: `error-${Date.now()}`,
          role: 'agent',
          content: result.response.message || 'I encountered an error. Please try again.',
          timestamp: new Date()
        }
        setMessages(prev => [...prev, errorMessage])
      }
    } catch (error) {
      // Network error
      const errorMessage: Message = {
        id: `error-${Date.now()}`,
        role: 'agent',
        content: 'I encountered a network error. Please check your connection and try again.',
        timestamp: new Date()
      }
      setMessages(prev => [...prev, errorMessage])
    } finally {
      setIsLoading(false)
      inputRef.current?.focus()
    }
  }

  const handleNewChat = () => {
    setMessages([])
    setInput('')
    inputRef.current?.focus()
  }

  const handleCopyResponse = (text: string) => {
    navigator.clipboard.writeText(text)
  }

  const handleQuestionClick = (question: string) => {
    setInput(question)
    inputRef.current?.focus()
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  return (
    <div className="h-screen flex flex-col bg-gray-50">
      {/* Fixed Header */}
      <header className="flex-shrink-0 bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center">
              <FileText className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900">Knowledge Base Assistant</h1>
              <p className="text-sm text-gray-600">Ask about company policies and procedures</p>
            </div>
          </div>
          <Button
            variant="outline"
            onClick={handleNewChat}
            className="gap-2"
          >
            <Plus className="h-4 w-4" />
            New Chat
          </Button>
        </div>
      </header>

      {/* Scrollable Chat Area */}
      <div className="flex-1 overflow-hidden">
        {messages.length === 0 ? (
          <WelcomeSection onQuestionClick={handleQuestionClick} />
        ) : (
          <ScrollArea className="h-full" ref={scrollAreaRef}>
            <div className="max-w-4xl mx-auto px-6 py-6">
              {messages.map((message) => (
                <MessageBubble
                  key={message.id}
                  message={message}
                  onCopy={handleCopyResponse}
                  onQuestionClick={handleQuestionClick}
                />
              ))}
              {isLoading && <TypingIndicator />}
            </div>
          </ScrollArea>
        )}
      </div>

      {/* Fixed Input Bar */}
      <div className="flex-shrink-0 bg-white border-t border-gray-200 px-6 py-4">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center gap-3">
            <Input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask about company policies..."
              className="flex-1 h-12 text-base"
              disabled={isLoading}
            />
            <Button
              onClick={() => handleSend()}
              disabled={!input.trim() || isLoading}
              className="h-12 px-6 gap-2 bg-blue-600 hover:bg-blue-700"
            >
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              Send
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
