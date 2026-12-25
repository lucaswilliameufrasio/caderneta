import { useEffect, useMemo, useRef, useState } from 'react'
import { Storage } from 'app-storage'
import { Transfer } from 'app-transfer'
import {
  ScrollView,
  ScrollViewContent,
  TapGestureRecognizer,
  Text,
  TextInput,
  View,
  useKeyboardInset,
  useSafeAreaInsets,
} from 'nitro-ui-renderer'
import { applyUpdate, confirmLaunch, fetchUpdate } from './ota'
import { color, radius, space, type } from './theme'
import {
  costs,
  dasStatus,
  formatBRL,
  formatKm,
  inMonth,
  lastDays,
  netCents,
  newId,
  onDay,
  parseBackup,
  parseMoney,
  parseQuantity,
  perKmCents,
  summarize,
  toCsv,
  type Shift,
} from './domain/ledger'

const STORAGE_KEY = 'shifts'
const DAS_KEY = 'das'

const clock = (iso: string) => {
  const date = new Date(iso)
  return `${`${date.getHours()}`.padStart(2, '0')}:${`${date.getMinutes()}`.padStart(2, '0')}`
}

const today = () => {
  const now = new Date()
  return `${`${now.getDate()}`.padStart(2, '0')}/${`${now.getMonth() + 1}`.padStart(2, '0')}`
}

const moneyInput = (cents: number) => (cents > 0 ? (cents / 100).toFixed(2).replace('.', ',') : '')

/** A row of the receipt: label on the left, amount on the right. */
function Line(props: { label: string; value: string; strong?: boolean; tone?: number }) {
  return (
    <View layout={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
      <Text fontSize={type.label} color={color.inkSoft} numberOfLines={1} iosRenderer="core-text">
        {props.label}
      </Text>
      <Text
        fontSize={props.strong ? type.value : type.label}
        fontWeight={props.strong ? 'bold' : 'semibold'}
        color={props.tone ?? color.ink}
        numberOfLines={1}
        iosRenderer="core-text"
      >
        {props.value}
      </Text>
    </View>
  )
}

/** Underlined field: a ticket to fill, not a rounded box. */
function Field(props: {
  label: string
  placeholder: string
  value: string
  onChange: (text: string) => void
  flex: number
  inputKey: string
}) {
  return (
    <View layout={{ flex: props.flex }}>
      <Text fontSize={type.micro} fontWeight="semibold" color={color.inkSoft} numberOfLines={1} iosRenderer="core-text">
        {props.label}
      </Text>
      {/* Padding gives the input a 44 pt touch target without changing the ruled line. */}
      <TextInput
        key={props.inputKey}
        placeholder={props.placeholder}
        defaultValue={props.value}
        onTextChanged={(change) => props.onChange(change.text)}
        layout={{ paddingVertical: space.m }}
      />
      <View layout={{ height: 1 }} style={{ background: color.line }} />
    </View>
  )
}

/** Rectangular receipt button: 48 pt tall for the primary action, 44 pt for small chips. */
function Button(props: {
  label: string
  onTap: () => void
  variant?: 'solid' | 'outline' | 'danger'
  small?: boolean
  textColor?: number
  textSize?: number
}) {
  const onTapRef = useRef(props.onTap)
  onTapRef.current = props.onTap
  const gesture = useMemo(() => {
    const recognizer = new TapGestureRecognizer()
    recognizer.onTap = () => onTapRef.current()
    return recognizer
  }, [])

  const variant = props.variant ?? 'outline'
  const background = variant === 'solid' ? color.brand : color.surface
  const border = variant === 'solid' ? color.brand : variant === 'danger' ? color.danger : color.line
  const foreground =
    props.textColor ?? (variant === 'solid' ? color.onBrand : variant === 'danger' ? color.danger : color.ink)

  return (
    <View
      layout={{
        height: props.small ? 44 : 48,
        paddingHorizontal: props.small ? space.s : space.m,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
      }}
      style={{ background, cornerRadius: radius.xs, borderColor: border }}
      gestureRecognizers={[gesture]}
    >
      <Text
        fontSize={props.textSize ?? (props.small ? type.micro : type.label)}
        fontWeight="bold"
        color={foreground}
        numberOfLines={1}
        iosRenderer="core-text"
      >
        {props.label}
      </Text>
    </View>
  )
}

export function App() {
  const safeArea = useSafeAreaInsets()
  const keyboardInset = useKeyboardInset()
  const storage = useMemo(() => new Storage(), [])
  const transfer = useMemo(() => new Transfer(), [])

  const [screen, setScreen] = useState<'home' | 'settings'>('home')
  const [shifts, setShifts] = useState<Shift[]>([])
  const [dasCents, setDasCents] = useState(0)
  const [gross, setGross] = useState('')
  const [km, setKm] = useState('')
  const [hours, setHours] = useState('')
  const [fuel, setFuel] = useState('')
  const [other, setOther] = useState('')
  const [formKey, setFormKey] = useState(0)
  const [message, setMessage] = useState<string | null>(null)
  const [dasInput, setDasInput] = useState('')
  const [dasKey, setDasKey] = useState(0)
  const [dasMessage, setDasMessage] = useState<string | null>(null)
  const [dataMessage, setDataMessage] = useState<string | null>(null)
  const [confirmClear, setConfirmClear] = useState(false)
  const [updateVersion, setUpdateVersion] = useState<string | null>(null)

  useEffect(() => {
    const raw = storage.read(STORAGE_KEY)
    if (raw !== '') {
      try {
        const parsed: unknown = JSON.parse(raw)
        if (Array.isArray(parsed)) {
          setShifts(parsed as Shift[])
        }
      } catch {
        // A corrupt file must not take the app down; the user can keep working.
      }
    }

    const storedDas = Number(storage.read(DAS_KEY))
    if (Number.isInteger(storedDas) && storedDas > 0) {
      setDasCents(storedDas)
      setDasInput(moneyInput(storedDas))
    }
  }, [storage])

  useEffect(() => {
    let alive = true
    confirmLaunch()
    fetchUpdate().then(
      (version) => {
        if (alive) {
          setUpdateVersion(version)
        }
      },
      // The ledger works offline: a failed check is not the user's problem.
      (error: unknown) => console.log('[ota]', String(error)),
    )
    return () => {
      alive = false
    }
  }, [])

  function persist(next: Shift[]) {
    setShifts(next)
    storage.write(STORAGE_KEY, JSON.stringify(next))
  }

  function add() {
    const grossCents = parseMoney(gross)
    if (grossCents === null || grossCents === 0) {
      setMessage('informe o bruto do dia')
      return
    }

    const shift: Shift = {
      id: newId(),
      at: new Date().toISOString(),
      grossCents,
      km: parseQuantity(km) ?? 0,
      hours: parseQuantity(hours) ?? 0,
      fuelCents: parseMoney(fuel) ?? 0,
      otherCents: parseMoney(other) ?? 0,
    }

    persist([...shifts, shift])
    setGross('')
    setKm('')
    setHours('')
    setFuel('')
    setOther('')
    setMessage(null)
    setFormKey((key) => key + 1)
  }

  function openSettings() {
    setDasInput(moneyInput(dasCents))
    setDasKey((key) => key + 1)
    setDasMessage(null)
    setDataMessage(null)
    setConfirmClear(false)
    setScreen('settings')
  }

  function saveDas() {
    const cents = parseMoney(dasInput)
    if (cents === null || cents <= 0) {
      setDasMessage('informe o valor do DAS, ex.: 76,90')
      return
    }
    setDasCents(cents)
    storage.write(DAS_KEY, String(cents))
    setDasInput(moneyInput(cents))
    setDasKey((key) => key + 1)
    setDasMessage('DAS do mês salvo')
  }

  function shareCsv() {
    const csv = toCsv(lastDays(shifts, 7))
    transfer.shareFile('caderneta-7-dias.csv', csv, 'text/csv').catch(() => {
      setDataMessage('não foi possível abrir o compartilhamento')
    })
  }

  function exportBackup() {
    setConfirmClear(false)
    transfer.shareFile('caderneta-backup.json', JSON.stringify(shifts), 'application/json').then(
      () => setDataMessage(`backup de ${shifts.length} ${shifts.length === 1 ? 'turno' : 'turnos'}`),
      () => setDataMessage('não foi possível abrir o compartilhamento'),
    )
  }

  function importBackup() {
    setConfirmClear(false)
    transfer.pickTextFile().then(
      (text) => {
        if (text === '') {
          setDataMessage('importação cancelada')
          return
        }
        const restored = parseBackup(text)
        if (restored === null) {
          setDataMessage('arquivo inválido — nada foi alterado')
          return
        }
        persist(restored)
        setDataMessage(`backup restaurado: ${restored.length} ${restored.length === 1 ? 'turno' : 'turnos'}`)
      },
      () => setDataMessage('não foi possível ler o arquivo'),
    )
  }

  function clearData() {
    setDataMessage(null)
    if (!confirmClear) {
      setConfirmClear(true)
      return
    }
    persist([])
    setConfirmClear(false)
    setDataMessage('dados apagados')
  }

  const day = onDay(shifts, new Date())
  const summary = summarize(day)
  const week = summarize(lastDays(shifts, 7))
  const recent = [...day].reverse().slice(0, 3)
  const weekDays = Array.from({ length: 7 }, (_, index) => {
    const date = new Date()
    date.setDate(date.getDate() - (6 - index))
    return { date, summary: summarize(onDay(shifts, date)) }
  })
  const weekPeak = Math.max(1, ...weekDays.map((entry) => Math.abs(entry.summary.netCents)))
  const weekday = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']

  const monthNet = summarize(inMonth(shifts, new Date())).netCents
  const das = dasStatus(dasCents, monthNet)
  const dasValue =
    dasCents <= 0 ? 'definir em ajustes' : das.covered ? 'coberto' : `faltam ${formatBRL(das.shortCents)}`
  const dasTone = dasCents <= 0 ? color.inkSoft : das.covered ? color.brand : color.accent

  return (
    <View layout={{ flex: 1 }} style={{ background: color.paper }}>
      <View
        layout={{
          paddingTop: safeArea.top + space.m,
          paddingHorizontal: space.l,
          paddingBottom: space.s,
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <View layout={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
          <View layout={{ width: 10, height: 10 }} style={{ background: color.brand }} />
          <Text fontSize={type.value} fontWeight="bold" color={color.ink} numberOfLines={1} iosRenderer="core-text">
            CADERNETA
          </Text>
        </View>
        {screen === 'home' ? (
          <Button label="AJUSTES" small onTap={openSettings} />
        ) : (
          <Button label="VOLTAR" small onTap={() => setScreen('home')} />
        )}
      </View>

      <ScrollView layout={{ flex: 1 }} contentInsetAdjustmentBehavior="never" showsVerticalScrollIndicator={false}>
        <ScrollViewContent
          layout={{
            paddingBottom: safeArea.bottom + keyboardInset + space.m,
            paddingHorizontal: space.l,
            gap: space.m,
          }}
        >

        {updateVersion === null ? null : (
          <View
            layout={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: space.m,
              padding: space.m,
              borderWidth: 1,
            }}
            style={{ background: color.surface, cornerRadius: radius.receipt, borderColor: color.brand }}
          >
            <View layout={{ flex: 1 }}>
              <Text fontSize={type.label} fontWeight="bold" color={color.brand}>
                {`Versão ${updateVersion} pronta`}
              </Text>
              <Text fontSize={type.label} color={color.inkSoft}>
                Baixada e verificada. Entra ao reabrir.
              </Text>
            </View>
            <Button label="REABRIR AGORA" small onTap={applyUpdate} />
          </View>
        )}

        {screen === 'home' ? (
          <>
            <View
              layout={{ padding: space.l, gap: space.s, borderWidth: 1 }}
              style={{ background: color.surface, cornerRadius: radius.receipt, borderColor: color.line }}
            >
              <View layout={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <View
                  layout={{ paddingHorizontal: space.s, paddingVertical: space.xs, borderWidth: 1 }}
                  style={{ background: color.stamp, cornerRadius: radius.xs, borderColor: color.brand }}
                >
                  <Text fontSize={type.micro} fontWeight="bold" color={color.brand} numberOfLines={1} iosRenderer="core-text">
                    LÍQUIDO
                  </Text>
                </View>
                <Text fontSize={type.micro} fontWeight="semibold" color={color.inkSoft} numberOfLines={1} iosRenderer="core-text">
                  {today()}
                </Text>
              </View>

              <Text fontSize={type.total} fontWeight="bold" color={summary.netCents >= 0 ? color.brand : color.danger} numberOfLines={1} iosRenderer="core-text">
                {formatBRL(summary.netCents)}
              </Text>

              <View layout={{ height: 1 }} style={{ background: color.line }} />

              <Line label="BRUTO" value={formatBRL(summary.grossCents)} />
              <Line label="CUSTOS" value={`− ${formatBRL(summary.costCents)}`} tone={color.accent} />
              <Line label="DAS DO MÊS" value={dasValue} tone={dasTone} />

              <View layout={{ height: 1 }} style={{ background: color.line }} />

              <View layout={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <View layout={{ flex: 1 }}>
                  <Text fontSize={type.micro} fontWeight="semibold" color={color.inkSoft} numberOfLines={1} iosRenderer="core-text">
                    POR KM
                  </Text>
                  <Text fontSize={type.value} fontWeight="bold" color={color.ink} numberOfLines={1} iosRenderer="core-text">
                    {formatBRL(summary.perKmCents)}
                  </Text>
                </View>
                <View layout={{ flex: 1 }}>
                  <Text fontSize={type.micro} fontWeight="semibold" color={color.inkSoft} numberOfLines={1} iosRenderer="core-text">
                    POR HORA
                  </Text>
                  <Text fontSize={type.value} fontWeight="bold" color={color.ink} numberOfLines={1} iosRenderer="core-text">
                    {formatBRL(summary.perHourCents)}
                  </Text>
                </View>
                <View layout={{ flex: 1 }}>
                  <Text fontSize={type.micro} fontWeight="semibold" color={color.inkSoft} numberOfLines={1} iosRenderer="core-text">
                    RODADOS
                  </Text>
                  <Text fontSize={type.value} fontWeight="bold" color={color.ink} numberOfLines={1} iosRenderer="core-text">
                    {`${formatKm(summary.km)} km`}
                  </Text>
                </View>
              </View>
            </View>

            <View
              layout={{ padding: space.m, gap: space.s, borderWidth: 1 }}
              style={{ background: color.surface, cornerRadius: radius.receipt, borderColor: color.line }}
            >
              <Text fontSize={type.micro} fontWeight="bold" color={color.inkSoft} numberOfLines={1} iosRenderer="core-text">
                LANÇAR TURNO
              </Text>
              <View layout={{ flexDirection: 'row', gap: space.l }}>
                <Field label="BRUTO" placeholder="0,00" value={gross} onChange={setGross} flex={1} inputKey={`g-${formKey}`} />
                <Field label="KM" placeholder="0,0" value={km} onChange={setKm} flex={1} inputKey={`k-${formKey}`} />
              </View>
              <View layout={{ flexDirection: 'row', gap: space.l }}>
                <Field label="HORAS" placeholder="0,0" value={hours} onChange={setHours} flex={1} inputKey={`h-${formKey}`} />
                <Field label="COMBUSTÍVEL" placeholder="0,00" value={fuel} onChange={setFuel} flex={1} inputKey={`f-${formKey}`} />
                <Field label="OUTROS" placeholder="0,00" value={other} onChange={setOther} flex={1} inputKey={`o-${formKey}`} />
              </View>

              <View layout={{ marginTop: space.xs }}>
                <Button label="LANÇAR" variant="solid" onTap={add} />
              </View>
              {message === null ? null : (
                <Text fontSize={type.label} color={color.danger} numberOfLines={1} iosRenderer="core-text">
                  {message}
                </Text>
              )}
            </View>

            <View layout={{ gap: space.s }}>
              <View layout={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text fontSize={type.micro} fontWeight="bold" color={color.inkSoft} numberOfLines={1} iosRenderer="core-text">
                  ÚLTIMOS
                </Text>
                <View layout={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
                  <Text fontSize={type.micro} fontWeight="semibold" color={color.inkSoft} numberOfLines={1} iosRenderer="core-text">
                    {day.length === 0 ? 'NADA HOJE' : `${day.length} HOJE`}
                  </Text>
                  <Button label="CSV 7 DIAS" small onTap={shareCsv} />
                </View>
              </View>
              {recent.length === 0 ? (
                <View
                  layout={{ padding: space.m, borderWidth: 1 }}
                  style={{ background: color.surface, cornerRadius: radius.receipt, borderColor: color.line }}
                >
                  <Text fontSize={type.label} color={color.inkSoft} numberOfLines={2}>
                    o primeiro turno do dia aparece aqui
                  </Text>
                </View>
              ) : (
                recent.map((shift) => (
                  <View
                    key={shift.id}
                    layout={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: space.m, borderWidth: 1, gap: space.m }}
                    style={{ background: color.surface, cornerRadius: radius.receipt, borderColor: color.line }}
                  >
                    <View
                      layout={{ paddingHorizontal: space.s, paddingVertical: space.xs }}
                      style={{ background: color.stamp, cornerRadius: radius.xs }}
                    >
                      <Text fontSize={type.micro} fontWeight="bold" color={color.ink} numberOfLines={1} iosRenderer="core-text">
                        {clock(shift.at)}
                      </Text>
                    </View>
                    <View layout={{ flex: 1 }}>
                      <Text fontSize={type.label} color={color.inkSoft} numberOfLines={1} iosRenderer="core-text">
                        {`${formatBRL(shift.grossCents)} · ${formatKm(shift.km)} km · custo ${formatBRL(costs(shift))}`}
                      </Text>
                    </View>
                    <View layout={{ alignItems: 'flex-end' }}>
                      <Text fontSize={type.value} fontWeight="bold" color={netCents(shift) >= 0 ? color.ink : color.danger} numberOfLines={1} iosRenderer="core-text">
                        {formatBRL(netCents(shift))}
                      </Text>
                      <Text fontSize={type.micro} color={color.inkSoft} numberOfLines={1} iosRenderer="core-text">
                        {`${formatBRL(perKmCents(shift))}/km`}
                      </Text>
                    </View>
                  </View>
                ))
              )}
            </View>

            <View
              layout={{ padding: space.m, gap: space.s, borderWidth: 1 }}
              style={{ background: color.surface, cornerRadius: radius.receipt, borderColor: color.line }}
            >
              <View layout={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text fontSize={type.micro} fontWeight="bold" color={color.inkSoft} numberOfLines={1} iosRenderer="core-text">
                  SEMANA
                </Text>
                <Text fontSize={type.micro} fontWeight="semibold" color={color.inkSoft} numberOfLines={1} iosRenderer="core-text">
                  LÍQUIDO POR DIA
                </Text>
              </View>
              <View layout={{ flexDirection: 'row', alignItems: 'flex-end', height: 96, gap: space.s }}>
                {weekDays.map((entry, index) => {
                  const isToday = index === 6
                  const height = entry.summary.shifts === 0 ? 4 : Math.max(8, Math.round((Math.abs(entry.summary.netCents) / weekPeak) * 80))
                  return (
                    <View key={index} layout={{ flex: 1, alignItems: 'center', gap: space.xs }}>
                      <View
                        layout={{ width: '100%', height }}
                        style={{ background: entry.summary.shifts === 0 ? color.line : isToday ? color.brand : color.stamp, cornerRadius: radius.xs }}
                      />
                      <Text
                        fontSize={type.micro}
                        fontWeight={isToday ? 'bold' : 'semibold'}
                        color={isToday ? color.brand : color.inkSoft}
                        numberOfLines={1}
                        iosRenderer="core-text"
                      >
                        {weekday[entry.date.getDay()]}
                      </Text>
                    </View>
                  )
                })}
              </View>
            </View>

            <View layout={{ height: 1 }} style={{ background: color.line }} />
            <View layout={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text fontSize={type.micro} fontWeight="bold" color={color.inkSoft} numberOfLines={1} iosRenderer="core-text">
                {`7 DIAS · ${formatKm(week.km)} KM`}
              </Text>
              <Text fontSize={type.value} fontWeight="bold" color={color.ink} numberOfLines={1} iosRenderer="core-text">
                {formatBRL(week.netCents)}
              </Text>
            </View>
          </>
        ) : (
          <>
            <View
              layout={{ padding: space.l, gap: space.s, borderWidth: 1 }}
              style={{ background: color.surface, cornerRadius: radius.receipt, borderColor: color.line }}
            >
              <Text fontSize={type.micro} fontWeight="bold" color={color.inkSoft} numberOfLines={1} iosRenderer="core-text">
                DAS DO MÊS
              </Text>
              <Text fontSize={type.label} color={color.inkSoft} numberOfLines={2}>
                valor fixo que o MEI paga por mês; fica coberto quando o líquido do mês alcança ele
              </Text>
              <View layout={{ flexDirection: 'row' }}>
                <Field
                  label="VALOR (R$)"
                  placeholder="0,00"
                  value={dasInput}
                  onChange={setDasInput}
                  flex={1}
                  inputKey={`das-${dasKey}`}
                />
              </View>
              <Button label="SALVAR DAS" variant="solid" onTap={saveDas} />
              {dasMessage === null ? null : (
                <Text fontSize={type.label} color={dasMessage.startsWith('informe') ? color.danger : color.brand} numberOfLines={1} iosRenderer="core-text">
                  {dasMessage}
                </Text>
              )}
              <View layout={{ height: 1 }} style={{ background: color.line }} />
              <Line label="LÍQUIDO DO MÊS" value={formatBRL(monthNet)} />
              <Line label="DAS" value={dasCents > 0 ? formatBRL(dasCents) : 'não definido'} />
              <Line
                label="SITUAÇÃO"
                value={dasCents <= 0 ? '—' : das.covered ? 'coberto' : `faltam ${formatBRL(das.shortCents)}`}
                tone={dasTone}
              />
            </View>

            <View
              layout={{ padding: space.l, gap: space.s, borderWidth: 1 }}
              style={{ background: color.surface, cornerRadius: radius.receipt, borderColor: color.line }}
            >
              <Text fontSize={type.micro} fontWeight="bold" color={color.inkSoft} numberOfLines={1} iosRenderer="core-text">
                BACKUP E LIMPEZA
              </Text>
              <Text fontSize={type.label} color={color.inkSoft} numberOfLines={2}>
                o backup sai em JSON pelo compartilhamento e volta pelo seletor de arquivos
              </Text>
              <Button label="EXPORTAR BACKUP" onTap={exportBackup} />
              <Button label="IMPORTAR BACKUP" onTap={importBackup} />
              <Button
                label={confirmClear ? 'CONFIRMAR APAGAR?' : 'APAGAR DADOS'}
                variant="danger"
                onTap={clearData}
              />
              {dataMessage === null ? null : (
                <Text fontSize={type.label} color={dataMessage.includes('inválido') || dataMessage.includes('não foi') ? color.danger : color.inkSoft} numberOfLines={2}>
                  {dataMessage}
                </Text>
              )}
            </View>

          </>
        )}
        </ScrollViewContent>
      </ScrollView>
    </View>
  )
}
