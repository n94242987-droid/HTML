import React, { useEffect, useState } from 'react';
import { Plus, RefreshCw, ShieldAlert, ShieldCheck, Trash2, Wifi, WifiOff } from 'lucide-react';
import { useFaceMark } from '../store/FaceMarkContext';

const IPV4_OR_CIDR = /^(?:\d{1,3}\.){3}\d{1,3}(?:\/(?:[0-9]|[1-2][0-9]|3[0-2]))?$/;
const IPV6_OR_CIDR = /^[0-9a-fA-F:]+(?:\/(?:[0-9]|[1-9][0-9]|1[0-1][0-9]|12[0-8]))?$/;

function isValidIpOrCidr(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 64) return false;
  if (IPV4_OR_CIDR.test(trimmed)) {
    const ipPart = trimmed.split('/')[0];
    return ipPart.split('.').every((octet) => Number(octet) >= 0 && Number(octet) <= 255);
  }
  return trimmed.includes(':') && IPV6_OR_CIDR.test(trimmed);
}

export const CampusWifiCard: React.FC = () => {
  const {
    currentUser,
    campusWifi,
    networkCheck,
    isCheckingNetwork,
    refreshNetworkStatus,
    updateCampusWifiConfig,
    pushToast,
  } = useFaceMark();

  const [enabled, setEnabled] = useState(campusWifi.enabled);
  const [networkName, setNetworkName] = useState(campusWifi.networkName);
  const [rules, setRules] = useState<string[]>(campusWifi.allowedCidrs);
  const [newRule, setNewRule] = useState('');
  const [ruleError, setRuleError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setEnabled(campusWifi.enabled);
    setNetworkName(campusWifi.networkName);
    setRules(campusWifi.allowedCidrs);
  }, [campusWifi.enabled, campusWifi.networkName, campusWifi.allowedCidrs]);

  const canManage = currentUser?.role === 'teacher' || currentUser?.role === 'admin';
  const isVerified = Boolean(networkCheck?.allowed);
  const isServerEnforced = Boolean(networkCheck?.serverEnforced);

  const handleAddRule = (rawValue?: string) => {
    const candidate = (rawValue ?? newRule).trim();
    if (!candidate) return;
    if (!isValidIpOrCidr(candidate)) {
      setRuleError('Enter a valid IPv4/IPv6 address or CIDR range (e.g. 203.0.113.10 or 203.0.113.0/24).');
      return;
    }
    if (rules.includes(candidate)) {
      setRuleError('That IP or subnet is already in the allowlist.');
      return;
    }
    if (rules.length >= 50) {
      setRuleError('Maximum of 50 allowed IP rules reached.');
      return;
    }
    setRuleError(null);
    setRules((prev) => [...prev, candidate]);
    if (rawValue === undefined) setNewRule('');
  };

  const handleRemoveRule = (rule: string) => {
    setRules((prev) => prev.filter((item) => item !== rule));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateCampusWifiConfig({
        enabled,
        networkName,
        allowedCidrs: rules,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleAddCurrentIp = async () => {
    const fresh = networkCheck ?? (await refreshNetworkStatus());
    if (!fresh.clientIp || fresh.clientIp === 'unavailable') {
      pushToast('error', 'Unable to detect your current IP address from the server.');
      return;
    }
    handleAddRule(fresh.clientIp);
  };

  return (
    <section className="p-6 rounded-2xl bg-light-surface-container-low/85 dark:bg-dark-surface-container/75 border border-light-outline-variant/60 dark:border-dark-outline-variant/50 shadow-sm flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
              isVerified
                ? 'bg-success/15 text-success'
                : 'bg-light-error-container/80 dark:bg-dark-error-container/80 text-light-on-error-container dark:text-dark-on-error-container'
            }`}
          >
            {isVerified ? <Wifi className="w-5 h-5" /> : <WifiOff className="w-5 h-5" />}
          </div>
          <div>
            <h2 className="font-headline font-semibold text-[19px]">College Wi-Fi Enforcement</h2>
            <p className="text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Student attendance is verified server-side against your campus Wi-Fi public IP / CIDR subnet.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => refreshNetworkStatus()}
          disabled={isCheckingNetwork}
          className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant text-[13px] font-semibold cursor-pointer disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isCheckingNetwork ? 'animate-spin' : ''}`} />
          <span>{isCheckingNetwork ? 'Checking...' : 'Check Network'}</span>
        </button>
      </div>

      {/* Live Status Strip */}
      <div className="p-4 rounded-xl bg-light-surface-container dark:bg-dark-surface-container-high/60 border border-light-outline-variant/40 dark:border-dark-outline-variant/40 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-[14px]">
          {isVerified ? (
            <ShieldCheck className="w-5 h-5 text-success shrink-0" />
          ) : (
            <ShieldAlert className="w-5 h-5 text-light-error dark:text-dark-error shrink-0" />
          )}
          <span className="font-semibold">
            {isVerified
              ? networkCheck?.reason === 'enforcement_disabled'
                ? 'Enforcement disabled — all networks allowed'
                : `Connected to ${campusWifi.networkName}`
              : networkCheck?.reason === 'no_college_ip_configured'
                ? 'No college Wi-Fi IP configured yet — attendance is blocked'
                : `Blocked — current network is outside ${campusWifi.networkName}`}
          </span>
        </div>
        <span className="font-mono text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
          Your IP: {networkCheck?.clientIp ?? 'detecting...'}
        </span>
      </div>

      {isServerEnforced && (
        <p className="text-[13px] text-warning font-medium">
          Server environment policy (`COLLEGE_WIFI_ALLOWED_IPS`) is active and overrides dashboard rules.
        </p>
      )}

      {canManage && !isServerEnforced && (
        <div className="flex flex-col gap-4 pt-2 border-t border-light-outline-variant/30 dark:border-dark-outline-variant/30">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
            <label className="flex flex-col gap-1.5">
              <span className="text-[13px] font-semibold">Campus Wi-Fi Label</span>
              <input
                type="text"
                maxLength={80}
                value={networkName}
                onChange={(e) => setNetworkName(e.target.value)}
                placeholder="College Campus Wi-Fi"
                className="min-h-[42px] px-3.5 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-[14px]"
              />
            </label>

            <label className="flex items-center justify-between gap-3 min-h-[42px] px-4 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant cursor-pointer">
              <span className="text-[13px] font-semibold">Require College Wi-Fi Only</span>
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="w-4 h-4 accent-emerald-500 cursor-pointer"
              />
            </label>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[13px] font-semibold">Allowed College Public IPs / CIDR Ranges</span>
              <button
                type="button"
                onClick={handleAddCurrentIp}
                className="text-[12px] font-semibold text-light-secondary dark:text-dark-secondary hover:underline cursor-pointer"
              >
                + Add My Current IP ({networkCheck?.clientIp ?? '...'})
              </button>
            </div>
            <div className="flex flex-wrap sm:flex-nowrap gap-2">
              <input
                type="text"
                value={newRule}
                onChange={(e) => {
                  setNewRule(e.target.value);
                  if (ruleError) setRuleError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddRule();
                  }
                }}
                placeholder="e.g. 203.0.113.10 or 203.0.113.0/24"
                className="flex-1 min-w-[200px] min-h-[42px] px-3.5 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-mono text-[13px]"
              />
              <button
                type="button"
                onClick={() => handleAddRule()}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant text-[13px] font-semibold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add</span>
              </button>
            </div>
            {ruleError && (
              <p className="text-[12px] text-light-error dark:text-dark-error">{ruleError}</p>
            )}
          </div>

          {rules.length === 0 ? (
            <p className="text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              No IPs added yet. While enforcement is enabled, student check-ins are blocked until at least one college Wi-Fi IP or CIDR range is saved.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {rules.map((rule) => (
                <div
                  key={rule}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-light-surface-container dark:bg-dark-surface-container-high border border-light-outline-variant/60 dark:border-dark-outline-variant/60 font-mono text-[12px]"
                >
                  <span>{rule}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveRule(rule)}
                    aria-label={`Remove ${rule}`}
                    className="text-light-error dark:text-dark-error hover:opacity-80 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-xl">
              Note: Web browsers cannot read Wi-Fi network names (SSID) directly for privacy, so campus Wi-Fi verification checks the device&apos;s public IP/subnet on the server.
            </p>
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="min-h-[40px] px-5 rounded-xl bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container text-[13px] font-semibold cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {saving ? 'Saving...' : 'Save Network Policy'}
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
