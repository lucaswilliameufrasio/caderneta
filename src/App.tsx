import { useEffect, useMemo, useRef, useState } from 'react'
import { Storage } from 'app-storage'
import {
  TapGestureRecognizer,
  Text,
  TextInput,
  View,
  useKeyboardInset,
  useSafeAreaInsets,
} from 'nitro-ui-renderer'
import { color, radius, space, type } from './theme'
import {
  costs,
  formatBRL,
  formatKm,
  lastDays,
  netCents,
  newId,
  onDay,
  parseMoney,
  parseQuantity,
  perKmCents,
  summarize,
  type Shift,
} from './domain/ledger'

const STORAGE_KEY = 'shifts'

const clock = (iso: string) => {
  const date = new Date(iso)
  return `${`${date.getHours()}`.padStart(2, '0')}:${`${date.getMinutes()}`.padStart(2, '0')}`
}

const today = () => {
  const now = new Date()
  return `${`${now.getDate()}`.padStart(2, '0')}/${`${now.getMonth() + 1}`.padStart(2, '0')}`
}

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
      <TextInput
        key={props.inputKey}
        placeholder={props.placeholder}
        defaultValue={props.value}
        onTextChanged={(change) => props.onChange(change.text)}
        layout={{ paddingVertical: space.s }}
      />
      <View layout={{ height: 1 }} style={{ background: color.line }} />
    </View>
  )
}

export function App() {
  const safeArea = useSafeAreaInsets()
  const keyboardInset = useKeyboardInset()
  const storage = useMemo(() => new Storage(), [])

  const [shifts, setShifts] = useState<Shift[]>([])
  const [gross, setGross] = useState('')
  const [km, setKm] = useState('')
  const [hours, setHours] = useState('')
  const [fuel, setFuel] = useState('')
  const [other, setOther] = useState('')
  const [formKey, setFormKey] = useState(0)
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    const raw = storage.read(STORAGE_KEY)
    if (raw === '') {
      return
    }
    try {
      const parsed: unknown = JSON.parse(raw)
      if (Array.isArray(parsed)) {
        setShifts(parsed as Shift[])
      }
    } catch {
      // A corrupt file must not take the app down; the user can keep working.
    }
  }, [storage])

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

  const addRef = useRef(add)
  addRef.current = add
  const addGesture = useMemo(() => {
    const recognizer = new TapGestureRecognizer()
    recognizer.onTap = () => addRef.current()
    return recognizer
  }, [])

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

  return (
    <View layout={{ flex: 1 }} style={{ background: color.paper }}>
      <View
        layout={{
          flex: 1,
          paddingTop: safeArea.top + space.m,
          paddingBottom: safeArea.bottom + keyboardInset + space.m,
          paddingHorizontal: space.l,
          gap: space.m,
        }}
      >
        <View layout={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View layout={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
            <View layout={{ width: 10, height: 10 }} style={{ background: color.brand }} />
            <Text fontSize={type.value} fontWeight="bold" color={color.ink} numberOfLines={1} iosRenderer="core-text">
              CADERNETA
            </Text>
          </View>
          <Text fontSize={type.micro} fontWeight="semibold" color={color.inkSoft} numberOfLines={1} iosRenderer="core-text">
            COMPROVANTE DO DIA
          </Text>
        </View>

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

          <View
            layout={{ marginTop: space.xs, paddingVertical: space.m, alignItems: 'center', borderWidth: 1 }}
            style={{ background: color.brand, cornerRadius: radius.xs, borderColor: color.brand }}
            gestureRecognizers={[addGesture]}
          >
            <Text fontSize={type.label} fontWeight="bold" color={color.onBrand} numberOfLines={1} iosRenderer="core-text">
              LANÇAR
            </Text>
          </View>
          {message === null ? null : (
            <Text fontSize={type.label} color={color.danger} numberOfLines={1} iosRenderer="core-text">
              {message}
            </Text>
          )}
        </View>

        <View layout={{ gap: space.s }}>
          <View layout={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text fontSize={type.micro} fontWeight="bold" color={color.inkSoft} numberOfLines={1} iosRenderer="core-text">
              ÚLTIMOS
            </Text>
            <Text fontSize={type.micro} fontWeight="semibold" color={color.inkSoft} numberOfLines={1} iosRenderer="core-text">
              {day.length === 0 ? 'NADA HOJE' : `${day.length} HOJE`}
            </Text>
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

        <View layout={{ flex: 1 }} />

        <View layout={{ height: 1 }} style={{ background: color.line }} />
        <View layout={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text fontSize={type.micro} fontWeight="bold" color={color.inkSoft} numberOfLines={1} iosRenderer="core-text">
            {`7 DIAS · ${formatKm(week.km)} KM`}
          </Text>
          <Text fontSize={type.value} fontWeight="bold" color={color.ink} numberOfLines={1} iosRenderer="core-text">
            {formatBRL(week.netCents)}
          </Text>
        </View>
      </View>
    </View>
  )
}
