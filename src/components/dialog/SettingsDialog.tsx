import { X } from "lucide-react";
import { useId, type JSX } from "react";
import { createCallable } from "react-call";
import { usePersistentState } from "../../util";

function BooleanSetting({ id, defaultValue }: { id: string, defaultValue: boolean }): JSX.Element {
    const hid = useId()
    const [setting, set] = usePersistentState(id, defaultValue);

    return (<div className="w-full min-h-16 flex justify-between items-center">
        <input type="checkbox" id={hid} checked={setting} onChange={(e) => set(e.currentTarget.checked)} />
        <label htmlFor={hid}>{id}</label>
    </div>)
}

export const SettingsDialog = createCallable((props) => {
    return (
        <div className="absolute top-0 left-0 w-screen h-screen backdrop-blur-md grid place-items-center z-50">
            <div className="bg-gray-900 border relative border-gray-800 p-6 rounded-lg shadow-lg w-[80vw] h-[90vh] flex flex-col justify-between gap-4 overflow-hidden">
                <div className="w-full flex justify-between">
                    <h3 className="text-lg font-bold text-gray-300 mb-4">Settings</h3>
                    <button className="text-gray-500 cursor-pointer" onClick={() => props.call.end()}><X size={32} /></button>
                </div>
                <div className="w-full h-full p-2 flex flex-col gap-2">
                    <BooleanSetting id="settings.formatTime" defaultValue={true} />
                    <BooleanSetting id="settings.hideWithoutOptimum" defaultValue={false} />
                </div>
            </div>
        </div>
    )
})