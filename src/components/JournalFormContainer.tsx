import { Plus, Trash2, ShieldAlert, Sparkles, AlertTriangle, CloudSun } from "lucide-react";

interface JournalFormContainerProps {
  activeTemplate: any; // JournalTemplate
  formData: Record<string, any>;
  onChangeFormData: (fieldId: string, value: any) => void;
}

export default function JournalFormContainer({
  activeTemplate,
  formData,
  onChangeFormData
}: JournalFormContainerProps) {
  
  const fields = activeTemplate?.fields || [];
  const activeFields = fields.filter((f: any) => f.isActive ?? true);

  const getFieldValue = (fieldId: string, defaultValue: any) => {
    if (formData[fieldId] !== undefined) return formData[fieldId];
    return defaultValue;
  };

  return (
    <div className="space-y-6">
      {activeFields.map((field: any) => {
        const value = getFieldValue(field.id, field.defaultValue);

        // 1. Text Type
        if (field.type === "text") {
          return (
            <div key={field.id} className="space-y-1.5 text-left">
              <label className="text-xs font-bold text-neutral-700 dark:text-neutral-300 block">
                {field.label}
              </label>
              <input
                type="text"
                value={value}
                onChange={(e) => onChangeFormData(field.id, e.target.value)}
                placeholder={field.placeholder || "Enter text..."}
                id={field.id}
                className="w-full p-3 bg-gray-55 dark:bg-neutral-900 border border-transparent dark:border-neutral-850 focus:border-emerald-500/30 focus:ring-1 focus:ring-emerald-500/20 text-xs rounded-xl text-neutral-800 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-550 transition-all"
              />
            </div>
          );
        }

        // 2. Textarea Type
        if (field.type === "textarea") {
          return (
            <div key={field.id} className="space-y-1.5 text-left">
              <label className="text-xs font-bold text-neutral-700 dark:text-neutral-400 block">
                {field.label}
              </label>
              <textarea
                value={value}
                onChange={(e) => onChangeFormData(field.id, e.target.value)}
                placeholder={field.placeholder || "Tell your story..."}
                id={field.id}
                className="w-full h-28 p-3 bg-gray-55 dark:bg-neutral-900 border border-transparent dark:border-neutral-850 focus:border-emerald-500/30 focus:ring-1 focus:ring-emerald-500/20 text-xs rounded-xl text-neutral-800 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-550 transition-all resize-none"
              />
            </div>
          );
        }

        // 3. Slider type
        if (field.type === "slider") {
          return (
            <div key={field.id} className="space-y-2 text-left">
              <div className="flex justify-between items-center">
                <label className="text-xs font-bold text-neutral-700 dark:text-neutral-400">
                  {field.label}
                </label>
                <span className="text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 px-2 py-0.5 rounded-md">
                  {value || 5} / 10
                </span>
              </div>
              <input
                type="range"
                min="1"
                max="10"
                value={value ?? 5}
                onChange={(e) => onChangeFormData(field.id, parseInt(e.target.value))}
                id={field.id}
                className="w-full h-1.5 bg-gray-150 dark:bg-neutral-800 rounded-lg appearance-none cursor-pointer accent-emerald-500"
              />
            </div>
          );
        }

        // 4. Select type
        if (field.type === "select") {
          return (
            <div key={field.id} className="space-y-1.5 text-left">
              <label className="text-xs font-bold text-neutral-700 dark:text-neutral-300 block">
                {field.label}
              </label>
              <select
                value={value}
                onChange={(e) => onChangeFormData(field.id, e.target.value)}
                id={field.id}
                className="w-full p-3 bg-gray-55 dark:bg-neutral-900 border border-transparent dark:border-neutral-850 focus:border-emerald-500/30 text-xs font-semibold rounded-xl text-neutral-800 dark:text-neutral-100 cursor-pointer"
              >
                {(field.options || []).map((opt: string) => (
                  <option key={opt} value={opt}>
                    {opt.toUpperCase()}
                  </option>
                ))}
              </select>
            </div>
          );
        }

        // 5. Chips/Multi-select type
        if (field.type === "chips") {
          const selectedList = value || [];
          const handleToggleChip = (opt: string) => {
            if (selectedList.includes(opt)) {
              onChangeFormData(field.id, selectedList.filter((x: string) => x !== opt));
            } else {
              onChangeFormData(field.id, [...selectedList, opt]);
            }
          };
          return (
            <div key={field.id} className="space-y-2 text-left">
              <label className="text-xs font-bold text-neutral-700 dark:text-neutral-400 block">
                {field.label}
              </label>
              <div className="flex flex-wrap gap-1.5">
                {(field.options || []).map((opt: string) => {
                  const isActive = selectedList.includes(opt);
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => handleToggleChip(opt)}
                      className={`text-[10px] font-bold px-2.5 py-1.5 rounded-full border transition-all cursor-pointer ${
                        isActive
                          ? "bg-emerald-600 border-emerald-600 text-white shadow-xs"
                          : "bg-gray-50 dark:bg-neutral-900 border-gray-150 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 hover:border-gray-200"
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        }

        // 6. SWOT Matrix input (Strengths, Weaknesses, Opportunities, Threats)
        if (field.type === "grid-swot") {
          const grid = value || { strengths: ["", "", ""], weaknesses: ["", "", ""], opportunities: ["", "", ""], threats: ["", "", ""] };
          const handleGridChange = (quadrant: 'strengths' | 'weaknesses' | 'opportunities' | 'threats', idx: number, val: string) => {
            const listCopy = [...grid[quadrant]];
            listCopy[idx] = val;
            onChangeFormData(field.id, { ...grid, [quadrant]: listCopy });
          };

          return (
            <div key={field.id} className="space-y-4 text-left">
              <label className="text-xs font-bold text-neutral-700 dark:text-neutral-400 block">
                {field.label}
              </label>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Strengths */}
                <div className="p-4 rounded-2xl bg-emerald-50/15 dark:bg-emerald-950/10 border border-emerald-100/50 dark:border-emerald-900/30">
                  <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-bold text-[11px] uppercase tracking-wider mb-2.5">
                    <Sparkles className="w-4 h-4 text-emerald-500" />
                    <span>Strengths (Internal / Positive)</span>
                  </div>
                  <div className="space-y-2">
                    {[0, 1, 2].map(idx => (
                      <input
                        key={`s-${idx}`}
                        type="text"
                        value={grid.strengths[idx] || ""}
                        onChange={(e) => handleGridChange('strengths', idx, e.target.value)}
                        placeholder={`Strength bullet ${idx + 1}`}
                        className="w-full bg-white dark:bg-[#07080b] p-2 text-xs rounded-lg border border-gray-100 dark:border-neutral-850 text-neutral-800 dark:text-neutral-200"
                      />
                    ))}
                  </div>
                </div>

                {/* Weaknesses */}
                <div className="p-4 rounded-2xl bg-rose-50/15 dark:bg-rose-950/10 border border-rose-100/50 dark:border-rose-900/30">
                  <div className="flex items-center gap-1.5 text-rose-700 dark:text-rose-400 font-bold text-[11px] uppercase tracking-wider mb-2.5">
                    <ShieldAlert className="w-4 h-4 text-rose-500" />
                    <span>Weaknesses (Internal / Barriers)</span>
                  </div>
                  <div className="space-y-2">
                    {[0, 1, 2].map(idx => (
                      <input
                        key={`w-${idx}`}
                        type="text"
                        value={grid.weaknesses[idx] || ""}
                        onChange={(e) => handleGridChange('weaknesses', idx, e.target.value)}
                        placeholder={`Weakness bullet ${idx + 1}`}
                        className="w-full bg-white dark:bg-[#07080b] p-2 text-xs rounded-lg border border-gray-100 dark:border-neutral-850 text-neutral-800 dark:text-neutral-200"
                      />
                    ))}
                  </div>
                </div>

                {/* Opportunities */}
                <div className="p-4 rounded-2xl bg-blue-50/15 dark:bg-blue-950/10 border border-blue-100/50 dark:border-blue-900/30">
                  <div className="flex items-center gap-1.5 text-blue-700 dark:text-blue-400 font-bold text-[11px] uppercase tracking-wider mb-2.5">
                    <CloudSun className="w-4 h-4 text-blue-500" />
                    <span>Opportunities (External / Growth)</span>
                  </div>
                  <div className="space-y-2">
                    {[0, 1, 2].map(idx => (
                      <input
                        key={`o-${idx}`}
                        type="text"
                        value={grid.opportunities[idx] || ""}
                        onChange={(e) => handleGridChange('opportunities', idx, e.target.value)}
                        placeholder={`Opportunity bullet ${idx + 1}`}
                        className="w-full bg-white dark:bg-[#07080b] p-2 text-xs rounded-lg border border-gray-100 dark:border-neutral-850 text-neutral-800 dark:text-neutral-200"
                      />
                    ))}
                  </div>
                </div>

                {/* Threats */}
                <div className="p-4 rounded-2xl bg-amber-50/15 dark:bg-amber-950/10 border border-amber-100/50 dark:border-amber-900/30">
                  <div className="flex items-center gap-1.5 text-amber-700 dark:text-amber-400 font-bold text-[11px] uppercase tracking-wider mb-2.5">
                    <AlertTriangle className="w-4 h-4 text-amber-500" />
                    <span>Threats (External / Risk)</span>
                  </div>
                  <div className="space-y-2">
                    {[0, 1, 2].map(idx => (
                      <input
                        key={`t-${idx}`}
                        type="text"
                        value={grid.threats[idx] || ""}
                        onChange={(e) => handleGridChange('threats', idx, e.target.value)}
                        placeholder={`Threat bullet ${idx + 1}`}
                        className="w-full bg-white dark:bg-[#07080b] p-2 text-xs rounded-lg border border-gray-100 dark:border-neutral-850 text-neutral-800 dark:text-neutral-200"
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          );
        }

        // 7. SWOT Action Plan Table
        if (field.type === "table-swot-action") {
          const planList = value || [];
          const handleFieldChange = (itemId: string, fieldKey: string, val: string) => {
            const updated = planList.map((pi: any) => pi.id === itemId ? { ...pi, [fieldKey]: val } : pi);
            onChangeFormData(field.id, updated);
          };
          const handleAddRow = () => {
            const newRow = { id: `ap-${Date.now()}`, problem: "", action: "", deadline: "", status: "pending" };
            onChangeFormData(field.id, [...planList, newRow]);
          };
          const handleRemoveRow = (itemId: string) => {
            onChangeFormData(field.id, planList.filter((pi: any) => pi.id !== itemId));
          };

          return (
            <div key={field.id} className="space-y-3 text-left">
              <div className="flex justify-between items-center">
                <label className="text-xs font-bold text-neutral-700 dark:text-neutral-400">
                  {field.label} (Action Items)
                </label>
                <button
                  type="button"
                  onClick={handleAddRow}
                  className="flex items-center gap-1 py-1 px-2.5 bg-gray-50 dark:bg-neutral-900 border border-gray-150 dark:border-neutral-800 text-[10px] font-bold uppercase rounded-lg text-neutral-700 dark:text-neutral-300 hover:bg-gray-100 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add Action</span>
                </button>
              </div>

              <div className="overflow-x-auto rounded-xl border border-gray-100 dark:border-neutral-850">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-gray-50/50 dark:bg-neutral-900/60 font-bold border-b border-gray-100 dark:border-neutral-850 text-neutral-500 dark:text-neutral-400">
                      <th className="p-2.5">Problem / Risk Target</th>
                      <th className="p-2.5">Immediate Action</th>
                      <th className="p-2.5">Deadline</th>
                      <th className="p-2.5">Status</th>
                      <th className="p-2.5 w-10"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-neutral-850">
                    {planList.map((row: any) => (
                      <tr key={row.id}>
                        <td className="p-1.5">
                          <input
                            type="text"
                            value={row.problem}
                            onChange={(e) => handleFieldChange(row.id, 'problem', e.target.value)}
                            placeholder="e.g. Under-developed skill"
                            className="w-full p-2 bg-transparent text-neutral-800 dark:text-neutral-200"
                          />
                        </td>
                        <td className="p-1.5">
                          <input
                            type="text"
                            value={row.action}
                            onChange={(e) => handleFieldChange(row.id, 'action', e.target.value)}
                            placeholder="e.g. Take 1-hr course"
                            className="w-full p-2 bg-transparent text-neutral-800 dark:text-neutral-200"
                          />
                        </td>
                        <td className="p-1.5">
                          <input
                            type="text"
                            value={row.deadline}
                            onChange={(e) => handleFieldChange(row.id, 'deadline', e.target.value)}
                            placeholder="e.g. Next Friday"
                            className="w-full p-2 bg-transparent text-neutral-800 dark:text-neutral-200"
                          />
                        </td>
                        <td className="p-1.5">
                          <select
                            value={row.status}
                            onChange={(e) => handleFieldChange(row.id, 'status', e.target.value)}
                            className="p-1.5 rounded-lg bg-gray-50 dark:bg-neutral-900 text-[11px] font-bold text-neutral-700 dark:text-neutral-300 pointer-events-auto"
                          >
                            <option value="pending">Pending</option>
                            <option value="in-progress">In Progress</option>
                            <option value="completed">Completed</option>
                          </select>
                        </td>
                        <td className="p-1.5 text-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveRow(row.id)}
                            className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/20 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        }

        // 8. Identity Comparison table (Past vs Present vs Future Direction)
        if (field.type === "table-identity") {
          const list = value || [];
          const handleRowChange = (idx: number, col: 'pastSelf' | 'presentSelf' | 'futureDirection', val: string) => {
            const listCopy = [...list];
            listCopy[idx] = { ...listCopy[idx], [col]: val };
            onChangeFormData(field.id, listCopy);
          };

          return (
            <div key={field.id} className="space-y-3 text-left">
              <label className="text-xs font-bold text-neutral-700 dark:text-neutral-400 block">
                {field.label} (Area Mapping)
              </label>

              <div className="overflow-x-auto rounded-xl border border-gray-100 dark:border-neutral-850">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-gray-50/50 dark:bg-neutral-900/60 font-bold border-b border-gray-100 dark:border-neutral-850 text-neutral-500 dark:text-neutral-400">
                      <th className="p-2.5">Psychological Area</th>
                      <th className="p-2.5">Past Self</th>
                      <th className="p-2.5">Present Self</th>
                      <th className="p-2.5">Future Direction</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-neutral-850">
                    {list.map((row: any, idx: number) => (
                      <tr key={row.area || idx}>
                        <td className="p-2.5 bg-gray-50/30 dark:bg-neutral-900/20 font-bold text-neutral-700 dark:text-neutral-300">
                          {row.area}
                        </td>
                        <td className="p-1.5">
                          <textarea
                            value={row.pastSelf || ""}
                            onChange={(e) => handleRowChange(idx, 'pastSelf', e.target.value)}
                            placeholder="How I was..."
                            className="w-full p-1.5 bg-transparent text-neutral-800 dark:text-neutral-100 text-xs h-12 border-transparent resize-none focus:bg-white dark:focus:bg-neutral-900 rounded-lg focus:border-emerald-500"
                          />
                        </td>
                        <td className="p-1.5">
                          <textarea
                            value={row.presentSelf || ""}
                            onChange={(e) => handleRowChange(idx, 'presentSelf', e.target.value)}
                            placeholder="Where I am now..."
                            className="w-full p-1.5 bg-transparent text-neutral-800 dark:text-neutral-100 text-xs h-12 border-transparent resize-none focus:bg-white dark:focus:bg-neutral-900 rounded-lg focus:border-emerald-500"
                          />
                        </td>
                        <td className="p-1.5">
                          <textarea
                            value={row.futureDirection || ""}
                            onChange={(e) => handleRowChange(idx, 'futureDirection', e.target.value)}
                            placeholder="Core trajectory..."
                            className="w-full p-1.5 bg-transparent text-neutral-800 dark:text-neutral-100 text-xs h-12 border-transparent resize-none focus:bg-white dark:focus:bg-neutral-900 rounded-lg focus:border-emerald-500"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        }

        // 9. Emotional Pattern Tracker Table
        if (field.type === "table-emotional") {
          const list = value || [];
          const handleRowChange = (idx: number, col: 'pastFrequency' | 'presentFrequency' | 'desiredState', val: string) => {
            const listCopy = [...list];
            listCopy[idx] = { ...listCopy[idx], [col]: val };
            onChangeFormData(field.id, listCopy);
          };

          return (
            <div key={field.id} className="space-y-3 text-left">
              <label className="text-xs font-bold text-neutral-700 dark:text-neutral-400 block">
                {field.label}
              </label>

              <div className="overflow-x-auto rounded-xl border border-gray-100 dark:border-neutral-850">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-gray-50/50 dark:bg-neutral-900/60 font-bold border-b border-gray-100 dark:border-neutral-850 text-neutral-500 dark:text-neutral-400">
                      <th className="p-2.5">Emotion Mood</th>
                      <th className="p-2.5">Past Frequency</th>
                      <th className="p-2.5">Present Frequency</th>
                      <th className="p-2.5">Desired State</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-neutral-850">
                    {list.map((row: any, idx: number) => (
                      <tr key={row.emotion || idx}>
                        <td className="p-2.5 font-bold text-neutral-700 dark:text-neutral-300 bg-gray-50/30 dark:bg-neutral-900/20">
                          {row.emotion}
                        </td>
                        {['pastFrequency', 'presentFrequency', 'desiredState'].map((colKey) => (
                          <td className="p-1.5 animate-pulse-slow" key={colKey}>
                            <select
                              value={row[colKey] || "Medium"}
                              onChange={(e) => handleRowChange(idx, colKey as any, e.target.value)}
                              className="w-full p-1.5 bg-gray-50 dark:bg-neutral-900 border border-gray-100 dark:border-neutral-800 text-[11px] rounded-lg"
                            >
                              <option value="Low">Low Frequency</option>
                              <option value="Medium">Medium Frequency</option>
                              <option value="High">High Frequency</option>
                            </select>
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        }

        // 10. Decision Options Comparison
        if (field.type === "table-decision-options") {
          const list = value || [];
          const handleRowChange = (itemId: string, col: string, val: string) => {
            const updated = list.map((item: any) => item.id === itemId ? { ...item, [col]: val } : item);
            onChangeFormData(field.id, updated);
          };
          const handleAddRow = () => {
            const newRow = { id: `o-${Date.now()}`, option: `Option ${list.length + 1}`, benefits: "", risks: "", longTermImpact: "", emotionalFeeling: "" };
            onChangeFormData(field.id, [...list, newRow]);
          };
          const handleRemoveRow = (itemId: string) => {
            onChangeFormData(field.id, list.filter((item: any) => item.id !== itemId));
          };

          return (
            <div key={field.id} className="space-y-3 text-left">
              <div className="flex justify-between items-center">
                <label className="text-xs font-bold text-neutral-700 dark:text-neutral-400">
                  {field.label}
                </label>
                <button
                  type="button"
                  onClick={handleAddRow}
                  className="flex items-center gap-1 py-1 px-2.5 bg-gray-50 dark:bg-neutral-900 border border-gray-150 dark:border-neutral-800 text-[10px] font-bold uppercase rounded-lg text-neutral-700 hover:bg-gray-100 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add Option</span>
                </button>
              </div>

              <div className="overflow-x-auto rounded-xl border border-gray-100 dark:border-neutral-850">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-gray-50/50 dark:bg-neutral-900/60 font-bold border-b border-gray-100 dark:border-neutral-850 text-neutral-500 dark:text-neutral-400">
                      <th className="p-2.5">Option Title</th>
                      <th className="p-2.5">Benefits / Gains</th>
                      <th className="p-2.5">Risks / Consequences</th>
                      <th className="p-2.5">Long-Term (10 Years)</th>
                      <th className="p-2.5">Emotional Response</th>
                      <th className="p-2.5 w-10"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-neutral-850">
                    {list.map((row: any) => (
                      <tr key={row.id}>
                        <td className="p-1.5 min-w-[100px]">
                          <input
                            type="text"
                            value={row.option}
                            onChange={(e) => handleRowChange(row.id, 'option', e.target.value)}
                            placeholder="Option name"
                            className="w-full p-1.5 font-bold text-neutral-800 dark:text-neutral-200"
                          />
                        </td>
                        <td className="p-1.5">
                          <textarea
                            value={row.benefits}
                            onChange={(e) => handleRowChange(row.id, 'benefits', e.target.value)}
                            placeholder="Pros..."
                            className="w-full p-1.5 bg-transparent text-neutral-800 dark:text-neutral-100 text-xs h-11 border-none focus:bg-white dark:focus:bg-neutral-950 resize-none rounded-lg"
                          />
                        </td>
                        <td className="p-1.5">
                          <textarea
                            value={row.risks}
                            onChange={(e) => handleRowChange(row.id, 'risks', e.target.value)}
                            placeholder="Cons..."
                            className="w-full p-1.5 bg-transparent text-neutral-800 dark:text-neutral-100 text-xs h-11 border-none focus:bg-white dark:focus:bg-neutral-950 resize-none rounded-lg"
                          />
                        </td>
                        <td className="p-1.5">
                          <textarea
                            value={row.longTermImpact}
                            onChange={(e) => handleRowChange(row.id, 'longTermImpact', e.target.value)}
                            placeholder="10yr horizon..."
                            className="w-full p-1.5 bg-transparent text-neutral-800 dark:text-neutral-100 text-xs h-11 border-none focus:bg-white dark:focus:bg-neutral-950 resize-none rounded-lg"
                          />
                        </td>
                        <td className="p-1.5">
                          <input
                            type="text"
                            value={row.emotionalFeeling}
                            onChange={(e) => handleRowChange(row.id, 'emotionalFeeling', e.target.value)}
                            placeholder="How it feels..."
                            className="w-full p-1.5 bg-transparent text-neutral-850 dark:text-neutral-200 text-xs focus:bg-white dark:focus:bg-neutral-950 rounded-lg"
                          />
                        </td>
                        <td className="p-1.5 text-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveRow(row.id)}
                            className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer animate-pulse-slow"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        }

        // 11. Decision Heatmap Table
        if (field.type === "table-decision-heatmap") {
          const list = value || [];
          const handleRowChange = (idx: number, col: 'option1Rating' | 'option2Rating' | 'option3Rating', val: number) => {
            const listCopy = [...list];
            listCopy[idx] = { ...listCopy[idx], [col]: val };
            onChangeFormData(field.id, listCopy);
          };

          return (
            <div key={field.id} className="space-y-3 text-left">
              <label className="text-xs font-bold text-neutral-700 dark:text-neutral-400 block">
                {field.label} (Weighted Heatmap Levels 1-10)
              </label>

              <div className="overflow-x-auto rounded-xl border border-gray-100 dark:border-neutral-850">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-gray-50/50 dark:bg-neutral-900/60 font-bold border-b border-gray-100 dark:border-neutral-850 text-neutral-500 dark:text-neutral-400">
                      <th className="p-2.5">Key Rational Factor</th>
                      <th className="p-2.5">Option 1 Score</th>
                      <th className="p-2.5">Option 2 Score</th>
                      <th className="p-2.5">Option 3 Score</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-neutral-850">
                    {list.map((row: any, idx: number) => (
                      <tr key={row.factor || idx}>
                        <td className="p-2.5 font-bold text-neutral-700 bg-gray-50/30 dark:bg-neutral-900/20 dark:text-neutral-300">
                          {row.factor}
                        </td>
                        {['option1Rating', 'option2Rating', 'option3Rating'].map((colKey) => {
                          const ratingVal = row[colKey] || 5;
                          // Heatmap styling logic based on value (higher is deeper green-emerald, lower is softer)
                          const colorStyle = ratingVal >= 8
                            ? "bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 font-bold"
                            : ratingVal >= 5
                            ? "bg-amber-500/10 text-amber-800 dark:text-amber-200"
                            : "bg-rose-500/10 text-rose-800 dark:text-rose-300";

                          return (
                            <td className={`p-1 text-center ${colorStyle} transition-all`} key={colKey}>
                              <select
                                value={ratingVal}
                                onChange={(e) => handleRowChange(idx, colKey as any, parseInt(e.target.value))}
                                className="w-full p-1 bg-transparent text-center border-none text-xs text-neutral-800 dark:text-neutral-100 font-bold cursor-pointer"
                              >
                                {[1,2,3,4,5,6,7,8,9,10].map(s => (
                                  <option value={s} key={s} className="bg-white dark:bg-[#0E1017]">{s} pts</option>
                                ))}
                              </select>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        }

        // 12. Habit Trigger analysis
        if (field.type === "table-habit-trigger") {
          const list = value || [];
          const handleRowChange = (itemId: string, col: string, val: string) => {
            const updated = list.map((item: any) => item.id === itemId ? { ...item, [col]: val } : item);
            onChangeFormData(field.id, updated);
          };
          const handleAddRow = () => {
            const newRow = { id: `tr-${Date.now()}`, trigger: "", emotion: "", actionTaken: "", result: "" };
            onChangeFormData(field.id, [...list, newRow]);
          };
          const handleRemoveRow = (itemId: string) => {
            onChangeFormData(field.id, list.filter((item: any) => item.id !== itemId));
          };

          return (
            <div key={field.id} className="space-y-3 text-left">
              <div className="flex justify-between items-center">
                <label className="text-xs font-bold text-neutral-700 dark:text-neutral-400">
                  {field.label}
                </label>
                <button
                  type="button"
                  onClick={handleAddRow}
                  className="flex items-center gap-1 py-1 px-2.5 bg-gray-50 dark:bg-neutral-900 border border-gray-150 dark:border-neutral-800 text-[10px] font-bold uppercase rounded-lg text-neutral-705 dark:text-neutral-300 hover:bg-gray-100 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add Habit Loop</span>
                </button>
              </div>

              <div className="overflow-x-auto rounded-xl border border-gray-100 dark:border-neutral-850">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-gray-50/50 dark:bg-neutral-900/60 font-bold border-b border-gray-100 dark:border-neutral-850 text-neutral-500 dark:text-neutral-400">
                      <th className="p-2.5">Cue / Trigger Context</th>
                      <th className="p-2.5">Emotional Need</th>
                      <th className="p-2.5">Routine / Action Taken</th>
                      <th className="p-2.5">Ultimate Reward / Result</th>
                      <th className="p-2.5 w-10"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-neutral-850">
                    {list.map((row: any) => (
                      <tr key={row.id}>
                        <td className="p-1.5">
                          <input
                            type="text"
                            value={row.trigger}
                            onChange={(e) => handleRowChange(row.id, 'trigger', e.target.value)}
                            placeholder="e.g. fatigue, afternoon"
                            className="w-full p-2 bg-transparent text-neutral-800 dark:text-neutral-100 focus:bg-white dark:focus:bg-neutral-900 rounded-lg text-xs"
                          />
                        </td>
                        <td className="p-1.5">
                          <input
                            type="text"
                            value={row.emotion}
                            onChange={(e) => handleRowChange(row.id, 'emotion', e.target.value)}
                            placeholder="e.g. stress release, comfort"
                            className="w-full p-2 bg-transparent text-neutral-800 dark:text-neutral-100 focus:bg-white dark:focus:bg-neutral-900 rounded-lg text-xs"
                          />
                        </td>
                        <td className="p-1.5">
                          <input
                            type="text"
                            value={row.actionTaken}
                            onChange={(e) => handleRowChange(row.id, 'actionTaken', e.target.value)}
                            placeholder="e.g. sugar snack, scrolling"
                            className="w-full p-2 bg-transparent text-neutral-800 dark:text-neutral-100 focus:bg-white dark:focus:bg-neutral-900 rounded-lg text-xs"
                          />
                        </td>
                        <td className="p-1.5">
                          <input
                            type="text"
                            value={row.result}
                            onChange={(e) => handleRowChange(row.id, 'result', e.target.value)}
                            placeholder="e.g. guilt, short burst"
                            className="w-full p-2 bg-transparent text-neutral-805 dark:text-neutral-200 focus:bg-white dark:focus:bg-neutral-900 rounded-lg text-xs"
                          />
                        </td>
                        <td className="p-1.5 text-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveRow(row.id)}
                            className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        }

        // 12. Weekly Pattern Visualization table
        if (field.type === "table-habit-weekly") {
          const list = value || [];
          const handleRowChange = (idx: number, col: 'energy' | 'focus' | 'mood' | 'discipline', val: string) => {
            const listCopy = [...list];
            listCopy[idx] = { ...listCopy[idx], [col]: val };
            onChangeFormData(field.id, listCopy);
          };

          return (
            <div key={field.id} className="space-y-3 text-left">
              <label className="text-xs font-bold text-neutral-700 dark:text-neutral-400 block">
                {field.label}
              </label>

              <div className="overflow-x-auto rounded-xl border border-gray-100 dark:border-neutral-850">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-gray-50/50 dark:bg-neutral-900/60 font-bold border-b border-gray-100 dark:border-neutral-850 text-neutral-500 dark:text-neutral-400">
                      <th className="p-2.5">Weekday</th>
                      <th className="p-2.5">Energy Level</th>
                      <th className="p-2.5">Focus State</th>
                      <th className="p-2.5">Mood State</th>
                      <th className="p-2.5">Discipline Index</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-neutral-850">
                    {list.map((row: any, idx: number) => (
                      <tr key={row.day || idx}>
                        <td className="p-2.5 font-bold text-neutral-600 dark:text-neutral-300 bg-gray-50/10 dark:bg-neutral-900/10">
                          {row.day}
                        </td>
                        {['energy', 'focus', 'mood', 'discipline'].map((colKey) => (
                          <td className="p-1.5" key={colKey}>
                            <select
                              value={row[colKey] || "medium"}
                              onChange={(e) => handleRowChange(idx, colKey as any, e.target.value)}
                              className="w-full p-1 text-xs bg-gray-50 dark:bg-neutral-900 text-neutral-800 dark:text-neutral-200 border border-gray-100 dark:border-neutral-800 rounded-lg cursor-pointer"
                            >
                              <option value="low">Low</option>
                              <option value="medium">Medium</option>
                              <option value="high">High</option>
                            </select>
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        }

        return null;
      })}
    </div>
  );
}
