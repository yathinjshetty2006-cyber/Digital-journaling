import { useState } from "react";
import { JournalTemplate, JournalCategory } from "../types";
import { 
  Settings, 
  Copy, 
  Trash2, 
  Plus, 
  ChevronUp, 
  ChevronDown, 
  ToggleLeft, 
  ToggleRight, 
  Layout, 
  Check, 
  Compass,
  Smile,
  Moon,
  Heart,
  TrendingUp,
  Sliders
} from "lucide-react";

interface TemplateStudioProps {
  templates: JournalTemplate[];
  onUpdateTemplates: (updated: JournalTemplate[]) => void;
}

const CATEGORY_META: Record<JournalCategory, { icon: any; color: string; desc: string }> = {
  Dream: { icon: Moon, color: "text-emerald-500 bg-emerald-55 dark:bg-emerald-950/20", desc: "Lucid metrics, sleep stats, symbol tracking" },
  Gratitude: { icon: Heart, color: "text-rose-500 bg-rose-55 dark:bg-rose-950/20", desc: "Daily gains, core contentments, improvements" },
  SWOT: { icon: Compass, color: "text-blue-500 bg-blue-55 dark:bg-blue-950/20", desc: "Strategic situation, decision assessment grids" },
  Calling: { icon: Sliders, color: "text-purple-500 bg-purple-55 dark:bg-purple-950/20", desc: "Past vs present identity comparison metrics" },
  Decision: { icon: TrendingUp, color: "text-amber-500 bg-amber-55 dark:bg-amber-950/20", desc: "Heatmap evaluation, option weighted analytics" },
  Habit: { icon: Smile, color: "text-teal-500 bg-teal-55 dark:bg-teal-950/20", desc: "Trigger-action mapping, weekly consistency" }
};

export default function TemplateStudio({ templates, onUpdateTemplates }: TemplateStudioProps) {
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(templates[0]?.id || "");
  const [newFieldName, setNewFieldName] = useState("");
  const [newFieldType, setNewFieldType] = useState<"text" | "textarea" | "slider">("text");

  const currentTemplate = templates.find(t => t.id === selectedTemplateId);

  const handleToggleField = (fieldId: string) => {
    if (!currentTemplate) return;
    const updatedTemplates = templates.map(t => {
      if (t.id === currentTemplate.id) {
        return {
          ...t,
          fields: t.fields.map(f => f.id === fieldId ? { ...f, isActive: !((f as any).isActive ?? true) } : f)
        };
      }
      return t;
    });
    onUpdateTemplates(updatedTemplates);
  };

  const handleRenameField = (fieldId: string, newLabel: string) => {
    if (!currentTemplate) return;
    const updatedTemplates = templates.map(t => {
      if (t.id === currentTemplate.id) {
        return {
          ...t,
          fields: t.fields.map(f => f.id === fieldId ? { ...f, label: newLabel } : f)
        };
      }
      return t;
    });
    onUpdateTemplates(updatedTemplates);
  };

  const handleMoveField = (index: number, direction: "up" | "down") => {
    if (!currentTemplate) return;
    const fieldsCopy = [...currentTemplate.fields];
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= fieldsCopy.length) return;

    // Swap elements
    const temp = fieldsCopy[index];
    fieldsCopy[index] = fieldsCopy[targetIndex];
    fieldsCopy[targetIndex] = temp;

    const updatedTemplates = templates.map(t => {
      if (t.id === currentTemplate.id) {
        return { ...t, fields: fieldsCopy };
      }
      return t;
    });
    onUpdateTemplates(updatedTemplates);
  };

  const handleDuplicateTemplate = () => {
    if (!currentTemplate) return;
    const newId = `dup-${currentTemplate.category.toLowerCase()}-${Date.now()}`;
    const newTemplate: JournalTemplate = {
      ...currentTemplate,
      id: newId,
      name: `${currentTemplate.name} (Copy)`,
      isActive: true,
      fields: currentTemplate.fields.map(f => ({ ...f, id: `${f.id}-copy-${Date.now()}` }))
    };

    onUpdateTemplates([...templates, newTemplate]);
    setSelectedTemplateId(newId);
  };

  const handleAddCustomField = () => {
    if (!currentTemplate || !newFieldName.trim()) return;
    
    const newField: any = {
      id: `custom-field-${Date.now()}`,
      label: newFieldName.trim(),
      type: newFieldType,
      placeholder: `Enter your ${newFieldName.toLowerCase()} here...`,
      defaultValue: newFieldType === "slider" ? 5 : ""
    };

    const updatedTemplates = templates.map(t => {
      if (t.id === currentTemplate.id) {
        return {
          ...t,
          fields: [...t.fields, newField]
        };
      }
      return t;
    });

    onUpdateTemplates(updatedTemplates);
    setNewFieldName("");
  };

  const handleDeleteTemplate = (id: string) => {
    if (templates.length <= 1) return;
    const filtered = templates.filter(t => t.id !== id);
    onUpdateTemplates(filtered);
    setSelectedTemplateId(filtered[0].id);
  };

  return (
    <div id="template-studio-viewport" className="space-y-6">
      <div className="flex flex-col lg:flex-row gap-6">
        
        {/* Left Column: Template Selection and Actions */}
        <div className="lg:w-1/3 space-y-4">
          <div className="bg-white dark:bg-[#0E1017] p-5 rounded-3xl border border-gray-100 dark:border-neutral-800/60 shadow-xs">
            <div className="flex items-center gap-2 mb-4">
              <Settings className="w-4 h-4 text-emerald-500" />
              <h3 className="text-xs font-bold text-neutral-800 dark:text-neutral-200 uppercase tracking-widest">
                Visual Template Studio
              </h3>
            </div>
            
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-4 leading-relaxed">
              Design templates matching your preferred reflection methodologies. Drag, toggle, clone, or append custom questions and tables.
            </p>

            <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
              {templates.map(temp => {
                const isSelected = temp.id === selectedTemplateId;
                const meta = CATEGORY_META[temp.category] || { icon: Layout, color: "text-gray-500 bg-gray-50" };
                const Icon = meta.icon;
                return (
                  <div 
                    key={temp.id}
                    onClick={() => setSelectedTemplateId(temp.id)}
                    className={`group flex items-center justify-between p-3 rounded-2xl border text-left cursor-pointer transition-all ${
                      isSelected 
                        ? "border-emerald-500 bg-emerald-50/20 dark:bg-emerald-950/20 ring-1 ring-emerald-500/20" 
                        : "border-gray-50 dark:border-neutral-850 bg-gray-50/50 dark:bg-neutral-900/60 hover:border-gray-200 dark:hover:border-neutral-750"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className={`p-2 rounded-xl block ${meta.color}`}>
                        <Icon className="w-3.5 h-3.5" />
                      </span>
                      <div>
                        <h4 className="text-xs font-bold text-neutral-800 dark:text-neutral-200 line-clamp-1">
                          {temp.name}
                        </h4>
                        <span className="text-[10px] text-neutral-400 dark:text-neutral-550 block capitalize">
                          Category: {temp.category}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 pt-4 border-t border-gray-50 dark:border-neutral-850 flex gap-2">
              <button 
                onClick={handleDuplicateTemplate}
                className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-gray-50 dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 hover:bg-gray-100 dark:hover:bg-neutral-800 text-[11px] font-bold border border-gray-100 dark:border-neutral-800 transition-all cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Duplicate Presets</span>
              </button>

              <button 
                onClick={() => handleDeleteTemplate(selectedTemplateId)}
                disabled={templates.length <= 1}
                className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/20 text-rose-600 dark:text-rose-450 hover:bg-rose-100 dark:hover:bg-rose-950/40 border border-rose-100/30 disabled:opacity-50 transition-all cursor-pointer"
                title="Delete Selected Template"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Add a custom question */}
          {currentTemplate && (
            <div className="bg-white dark:bg-[#0E1017] p-5 rounded-3xl border border-gray-100 dark:border-neutral-800/60 shadow-xs">
              <div className="flex items-center gap-2 mb-3">
                <Plus className="w-4 h-4 text-emerald-500" />
                <h4 className="text-xs font-bold text-neutral-800 dark:text-neutral-200 uppercase tracking-widest">
                  Expand Template
                </h4>
              </div>
              
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mb-3.5">
                Add a new dynamic reflection slot or self-scoring slider into the active template flow.
              </p>

              <div className="space-y-3">
                <div>
                  <label className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider block mb-1">
                    Prompt Question / Field Label
                  </label>
                  <input 
                    type="text"
                    value={newFieldName}
                    onChange={(e) => setNewFieldName(e.target.value)}
                    placeholder="e.g. Life alignment coefficient"
                    className="w-full p-2.5 bg-gray-50/50 dark:bg-neutral-900 text-xs rounded-xl border border-gray-150 dark:border-neutral-800 text-neutral-800 dark:text-neutral-100"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider block mb-1">
                    Structure Type
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: "text", label: "Short Text" },
                      { id: "textarea", label: "Long Text" },
                      { id: "slider", label: "Score Slider" }
                    ].map(st => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setNewFieldType(st.id as any)}
                        className={`p-2 rounded-xl text-[10px] font-bold border transition-all ${
                          newFieldType === st.id 
                            ? "bg-emerald-500 border-emerald-500 text-white" 
                            : "bg-gray-50 dark:bg-neutral-900 border-gray-150 dark:border-neutral-800 text-neutral-600 dark:text-neutral-450 hover:border-gray-250"
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>

                <button 
                  onClick={handleAddCustomField}
                  disabled={!newFieldName.trim()}
                  className="w-full flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-neutral-300 dark:disabled:bg-neutral-800 text-white text-[11px] font-bold uppercase tracking-wider transition-all cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Append Field</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Schema Reorder and Configuration */}
        <div className="flex-1">
          {currentTemplate ? (
            <div className="bg-white dark:bg-[#0E1017] p-6 rounded-3xl border border-gray-100 dark:border-neutral-800/60 shadow-xs space-y-6">
              
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-gray-50 dark:border-neutral-850 pb-4">
                <div>
                  <h3 className="text-sm font-bold text-neutral-800 dark:text-neutral-100">
                    {currentTemplate.name}
                  </h3>
                  <p className="text-xs text-neutral-500 dark:text-neutral-450 mt-0.5">
                    Modifying system layout configurations for category: <span className="font-semibold text-emerald-500 uppercase">{currentTemplate.category}</span>
                  </p>
                </div>
                
                <input 
                  type="text"
                  value={currentTemplate.name}
                  onChange={(e) => {
                    const renamed = templates.map(t => t.id === currentTemplate.id ? { ...t, name: e.target.value } : t);
                    onUpdateTemplates(renamed);
                  }}
                  className="p-2 px-3 text-xs font-semibold bg-gray-55 dark:bg-neutral-900 border border-gray-100 dark:border-neutral-800 rounded-xl max-w-[220px]"
                  placeholder="Template Name"
                />
              </div>

              {/* Fields List */}
              <div className="space-y-3">
                <div className="flex justify-between items-center text-[10px] font-bold text-neutral-400 uppercase tracking-widest pl-1">
                  <span>Template Blocks & Order</span>
                  <span>Interactive Rules</span>
                </div>

                <div className="space-y-2.5">
                  {(currentTemplate.fields || []).map((field, idx) => {
                    const isFieldActive = (field as any).isActive ?? true;
                    // Standard complex grids cannot undergo simple deletion to avoid state corruption
                    const isComplexType = [
                      "grid-swot", 
                      "table-identity", 
                      "table-emotional", 
                      "table-swot-action", 
                      "table-decision-options", 
                      "table-decision-heatmap", 
                      "table-habit-trigger", 
                      "table-habit-weekly"
                    ].includes(field.type);

                    return (
                      <div 
                        key={field.id}
                        className={`flex items-center justify-between p-3.5 rounded-2xl bg-[#FCFDFD] dark:bg-[#08090C] border border-gray-100/60 dark:border-neutral-850/60 transition-all ${
                          !isFieldActive ? "opacity-45 scale-[0.98]" : ""
                        }`}
                      >
                        <div className="flex items-center gap-3.5 flex-1 min-w-0 pr-4">
                          {/* Order buttons */}
                          <div className="flex flex-col gap-0.5">
                            <button 
                              onClick={() => handleMoveField(idx, "up")}
                              disabled={idx === 0}
                              className="p-1 rounded bg-gray-50 dark:bg-neutral-900 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-250 disabled:opacity-30 cursor-pointer"
                            >
                              <ChevronUp className="w-3 h-3" />
                            </button>
                            <button 
                              onClick={() => handleMoveField(idx, "down")}
                              disabled={idx === currentTemplate.fields.length - 1}
                              className="p-1 rounded bg-gray-50 dark:bg-neutral-900 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-250 disabled:opacity-30 cursor-pointer"
                            >
                              <ChevronDown className="w-3 h-3" />
                            </button>
                          </div>

                          <div className="flex-1 min-w-0">
                            <input 
                              type="text"
                              value={field.label}
                              onChange={(e) => handleRenameField(field.id, e.target.value)}
                              className="text-xs font-bold text-neutral-800 dark:text-neutral-200 bg-transparent border-b border-transparent hover:border-gray-200 dark:hover:border-neutral-800 focus:border-emerald-500 focus:outline-none w-full py-0.5"
                            />
                            <div className="flex items-center gap-2 mt-1">
                              <span className="text-[9px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 bg-gray-150 dark:bg-neutral-800 text-neutral-500 dark:text-neutral-400 rounded-full">
                                {field.type}
                              </span>
                              {isComplexType && (
                                <span className="text-[8px] bg-amber-50 dark:bg-amber-950/20 text-amber-600 dark:text-amber-400 font-bold px-1.5 py-0.5 rounded-md">
                                  Structural Grid
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Toggle Active status */}
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => handleToggleField(field.id)}
                            className="text-neutral-405 hover:text-emerald-500 transition-colors cursor-pointer"
                            title={isFieldActive ? "Deactivate Question" : "Activate Question"}
                          >
                            {isFieldActive ? (
                              <ToggleRight className="w-6 h-6 text-emerald-500" />
                            ) : (
                              <ToggleLeft className="w-6 h-6 text-neutral-400 dark:text-neutral-600" />
                            )}
                          </button>
                          
                          {/* Clear field if custom */}
                          {field.id.startsWith("custom-field-") && (
                            <button
                              onClick={() => {
                                const updated = templates.map(t => {
                                  if (t.id === currentTemplate.id) {
                                    return { ...t, fields: t.fields.filter(f => f.id !== field.id) };
                                  }
                                  return t;
                                });
                                onUpdateTemplates(updated);
                              }}
                              className="p-1 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/20 transition-all cursor-pointer"
                              title="Delete Custom Field"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="p-12 text-center border-2 border-dashed border-gray-150 dark:border-neutral-850 rounded-3xl text-neutral-400">
              No template loaded. Click a presets item on the left block to begin customizing.
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
