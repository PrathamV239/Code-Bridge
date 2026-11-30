import axiosInstance from "@/api/pistonApi"
import { Language, RunContext as RunContextType } from "@/types/run"
import langMap from "lang-map"
import {
    ReactNode,
    createContext,
    useContext,
    useEffect,
    useState,
} from "react"
import toast from "react-hot-toast"
import { useFileSystem } from "./FileContext"

const RunCodeContext = createContext<RunContextType | null>(null)

interface PistonExecutionResponse {
    compile?: {
        stderr?: string
        stdout?: string
    }
    run?: {
        stderr?: string
        stdout?: string
        output?: string
    }
}

export const useRunCode = () => {
    const context = useContext(RunCodeContext)
    if (context === null) {
        throw new Error(
            "useRunCode must be used within a RunCodeContextProvider",
        )
    }
    return context
}

const RunCodeContextProvider = ({ children }: { children: ReactNode }) => {
    const { activeFile } = useFileSystem()
    const [input, setInput] = useState<string>("")
    const [output, setOutput] = useState<string>("")
    const [isRunning, setIsRunning] = useState<boolean>(false)
    const [supportedLanguages, setSupportedLanguages] = useState<Language[]>([])
    const [selectedLanguage, setSelectedLanguage] = useState<Language>({
        language: "",
        version: "",
        aliases: [],
    })

    useEffect(() => {
        const fetchSupportedLanguages = async () => {
            try {
                const languages = await axiosInstance.get("/runtimes")
                setSupportedLanguages(languages.data)
            } catch (error: any) {
                toast.error("Failed to fetch supported languages")
                if (error?.response?.data) console.error(error?.response?.data)
            }
        }

        fetchSupportedLanguages()
    }, [])

    // Set the selected language based on the file extension
    useEffect(() => {
        if (supportedLanguages.length === 0 || !activeFile?.name) return

        const extension = activeFile.name.split(".").pop()
        if (extension) {
            const languageName = langMap.languages(extension)
            const language = supportedLanguages.find(
                (lang) =>
                    lang.aliases.includes(extension) ||
                    languageName.includes(lang.language.toLowerCase()),
            )
            if (language) setSelectedLanguage(language)
        } else setSelectedLanguage({ language: "", version: "", aliases: [] })
    }, [activeFile?.name, supportedLanguages])

    const runCode = async () => {
        if (!selectedLanguage.language || !selectedLanguage.version) {
            toast.error("Please select a supported language")
            return
        }
        if (!activeFile) {
            toast.error("Please open a file to run the code")
            return
        }

        toast.loading("Running code...")
        setIsRunning(true)

        try {
            const { language, version } = selectedLanguage

            const response =
                await axiosInstance.post<PistonExecutionResponse>(
                    "/execute",
                    {
                        language,
                        version,
                        files: [
                            {
                                name: activeFile.name,
                                content: activeFile.content,
                            },
                        ],
                        stdin: input,
                    },
                )
            const { compile, run } = response.data
            const result =
                run?.stderr ||
                run?.output ||
                run?.stdout ||
                compile?.stderr ||
                compile?.stdout

            if (result === undefined) {
                throw new Error("Piston returned an unexpected response")
            }

            setOutput(result || "Program finished with no output.")
        } catch (error: unknown) {
            console.error("Failed to run code:", error)
            toast.dismiss()
            const message =
                error instanceof Error ? error.message : "Unknown error"
            toast.error(`Failed to run code: ${message}`)
        } finally {
            setIsRunning(false)
            toast.dismiss()
        }
    }

    return (
        <RunCodeContext.Provider
            value={{
                setInput,
                output,
                isRunning,
                supportedLanguages,
                selectedLanguage,
                setSelectedLanguage,
                runCode,
            }}
        >
            {children}
        </RunCodeContext.Provider>
    )
}

export { RunCodeContextProvider }
export default RunCodeContext
