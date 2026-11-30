import { ICopilotContext } from "@/types/copilot"
import axios from "axios"
import { createContext, ReactNode, useContext, useState } from "react"
import toast from "react-hot-toast"

const CopilotContext = createContext<ICopilotContext | null>(null)
const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || "http://localhost:3000"

// eslint-disable-next-line react-refresh/only-export-components
export const useCopilot = () => {
    const context = useContext(CopilotContext)
    if (context === null) {
        throw new Error(
            "useCopilot must be used within a CopilotContextProvider",
        )
    }
    return context
}

const CopilotContextProvider = ({ children }: { children: ReactNode }) => {
    const [input, setInput] = useState<string>("")
    const [output, setOutput] = useState<string>("")
    const [isRunning, setIsRunning] = useState<boolean>(false)

    const generateCode = async () => {
        if (!input.trim()) {
            toast.error("Please write a prompt")
            return
        }

        toast.loading("Generating code...")
        setIsRunning(true)

        try {
            const response = await axios.post<{ text: string }>(
                `${BACKEND_URL}/api/copilot`,
                { prompt: input },
            )
            const code = response.data.text
            if (!code?.trim()) {
                throw new Error("The AI service returned an empty response")
            }

            setOutput(code)
            toast.success("Code generated successfully")
        } catch (error: unknown) {
            console.error("Failed to generate code:", error)
            const message = axios.isAxiosError<{ error?: string }>(error)
                ? (error.response?.data?.error ?? error.message)
                : error instanceof Error
                  ? error.message
                  : "Unknown error"
            toast.error(`Failed to generate code: ${message}`)
        } finally {
            setIsRunning(false)
            toast.dismiss()
        }
    }

    return (
        <CopilotContext.Provider
            value={{
                setInput,
                output,
                isRunning,
                generateCode,
            }}
        >
            {children}
        </CopilotContext.Provider>
    )
}

export { CopilotContextProvider }
export default CopilotContext
