import { Circle, LoaderCircle, X } from "lucide-react";
import { useState } from "react";
import { createCallable } from "react-call";

async function sendFile(file: File) {
    const data = new FormData();
    data.append("file", file);

    const response = await fetch("/api/problems/upload", {
        method: "POST",
        body: data
    });

    if (!response.ok)
        throw new Error("Upload failed");

    return await response.json();
}

export const UploadDialog = createCallable<void, boolean>((props) => {
    const [isProcessing, setIsProcessing] = useState(false);

    return (
        <div className="absolute top-0 left-0 w-screen h-screen backdrop-blur-md grid place-items-center z-50">
            <div className="bg-gray-900 border relative border-gray-800 p-6 rounded-lg shadow-lg w-[50vw] h-[50vh] flex flex-col justify-between gap-4 overflow-hidden">
                <div className="w-full flex justify-between">
                    <h3 className="text-lg font-bold text-gray-300 mb-4">Upload Problem</h3>
                    <button className="text-gray-500 cursor-pointer" onClick={() => props.call.end(false)}><X size={32} /></button>
                </div>
                <div className="w-full h-full p-4 border-2 border-dashed border-gray-00 text-gray-500 rounded-lg flex flex-col items-center justify-center gap-4">
                    {isProcessing && <div className="absolute top-0 left-0 w-full h-full bg-gray-950/50 grid place-items-center">
                        <LoaderCircle size={50} className="animate-spin" />
                    </div>}
                    <p>Drag file here</p>
                    <p className="font-bold text-xl">OR</p>
                    <div>
                        <input type="file" className="block w-full text-sm text-gray-400
                    file:mr-4 file:py-2 file:px-4
                    file:bg-blue-600 file:text-white
                    file:border-0
                    file:cursor-pointer
                    hover:file:bg-blue-700" accept=".txt, .col, .col.b" onChange={async (e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                    setIsProcessing(true);
                                    await sendFile(file);
                                    return props.call.end(true);
                                }
                                props.call.end(false);
                            }} />
                    </div>
                </div>
            </div>
        </div>
    )
})