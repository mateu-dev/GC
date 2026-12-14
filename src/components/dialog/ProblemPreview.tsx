import { createCallable } from "react-call";
import { useApi } from "../../util";
import { type PROBLEM_METADATA } from '../../../server/database/schema';
import { LoaderCircle, X } from "lucide-react";
import { useEffect } from "react";

type ProblemContent = {
    metadata: typeof PROBLEM_METADATA.$inferSelect;
    content: string;
}

export const ProblemPreview = createCallable<{ uid: string }>(({ call, uid }) => {
    const [file,] = useApi<ProblemContent | undefined>(`/api/problem/${uid}`, undefined);

    useEffect(() => {
        const exit = (e: KeyboardEvent) => e.key === "Escape" && call.end();

        document.addEventListener("keyup", exit)
        return () => {
            document.removeEventListener("keyup", exit);
        };
    })

    return (
        <div className="absolute top-0 left-0 w-screen h-screen backdrop-blur-md grid place-items-center z-50">
            <div className="bg-gray-900 border relative border-gray-800 p-2 rounded-lg shadow-lg w-[80vw] h-[90vh] flex flex-col justify-between gap-4 overflow-hidden">
                {!file && <div className="w-full h-full grid place-items-center">
                    <LoaderCircle size={50} className="animate-spin" color="whitesmoke" />
                </div>}
                {file && <>
                    <div className="w-full flex justify-between px-4">
                        <h3 className="text-lg font-bold text-gray-300 mb-4">Problem: {file.metadata.filename}</h3>
                        <button className="text-gray-500 cursor-pointer" onClick={() => call.end()}><X size={32} /></button>
                    </div>
                    <div className="w-full h-full bg-gray-950 text-gray-600 py-2 pl-4 border border-gray-800 rounded">
                        <textarea className="w-full h-full" disabled>{file.content}</textarea>
                    </div>
                </>
                }
            </div>
        </div>
    )
})