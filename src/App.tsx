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

const time = (iso: string) => {
  const date = new Date(iso)
  return `${`${date.getHours()}`.padStart(2, '0')}:${`${date.getMinutes()}`.padStart(2, '0')}`
}

/** A labelled money/quantity field; `money` picks the placeholder. */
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
        layout={{ marginTop: space.xs, paddingVertical: space.s, paddingHorizontal: space.m, borderWidth: 1 }}
        style={{ background: color.surface, cornerRadius: radius.chip, borderColor: color.line }}
      />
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

  // The gesture is created once; the callback always reads the latest fields.
  const addRef = useRef(add)
  addRef.current = add
  const addGesture = useMemo(() => {
    const recognizer = new TapGestureRecognizer()
    recognizer.onTap = () => addRef.current()
    return recognizer
  }, [])

  const today = onDay(shifts, new Date())
  const todaySummary = summarize(today)
  const week = summarize(lastDays(shifts, 7))
  const recent = [...today].reverse().slice(0, 3)

  return (
    <View layout={{ flex: 1 }} style={{ background: color.canvas }}>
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
          <Text fontSize={type.label} fontWeight="bold" color={color.ink} numberOfLines={1}>
            CADERNETA
          </Text>
          <Text fontSize={type.micro} fontWeight="semibold" color={color.inkSoft} numberOfLines={1} iosRenderer="core-text">
            QUANTO SOBRA DE VERDADE
          </Text>
        </View>

        <View
          layout={{ padding: space.l, borderWidth: 1, gap: space.xs }}
          style={{ background: color.lcd, cornerRadius: radius.card, borderColor: color.lcd }}
        >
          <Text fontSize={type.micro} fontWeight="semibold" color={color.lcdSoft} numberOfLines={1} iosRenderer="core-text">
            HOJE LÍQUIDO
          </Text>
          <Text fontSize={40} fontWeight="bold" color={todaySummary.netCents >= 0 ? color.onLcd : color.primary} numberOfLines={1} iosRenderer="core-text">
            {formatBRL(todaySummary.netCents)}
          </Text>
          <View layout={{ flexDirection: 'row', gap: space.xl }}>
            <View>
              <Text fontSize={type.micro} fontWeight="semibold" color={color.lcdSoft} numberOfLines={1} iosRenderer="core-text">
                POR KM
              </Text>
              <Text fontSize={type.body} fontWeight="semibold" color={color.onLcd} numberOfLines={1} iosRenderer="core-text">
                {formatBRL(todaySummary.perKmCents)}
              </Text>
            </View>
            <View>
              <Text fontSize={type.micro} fontWeight="semibold" color={color.lcdSoft} numberOfLines={1} iosRenderer="core-text">
                POR HORA
              </Text>
              <Text fontSize={type.body} fontWeight="semibold" color={color.onLcd} numberOfLines={1} iosRenderer="core-text">
                {formatBRL(todaySummary.perHourCents)}
              </Text>
            </View>
            <View>
              <Text fontSize={type.micro} fontWeight="semibold" color={color.lcdSoft} numberOfLines={1} iosRenderer="core-text">
                KM
              </Text>
              <Text fontSize={type.body} fontWeight="semibold" color={color.onLcd} numberOfLines={1} iosRenderer="core-text">
                {formatKm(todaySummary.km)}
              </Text>
            </View>
          </View>
        </View>

        <View
          layout={{ padding: space.m, gap: space.s, borderWidth: 1 }}
          style={{ background: color.surface, cornerRadius: radius.card, borderColor: color.line }}
        >
          <View layout={{ flexDirection: 'row', gap: space.s }}>
            <Field label="BRUTO" placeholder="0,00" value={gross} onChange={setGross} flex={1} inputKey={`g-${formKey}`} />
            <Field label="KM" placeholder="0,0" value={km} onChange={setKm} flex={1} inputKey={`k-${formKey}`} />
          </View>
          <View layout={{ flexDirection: 'row', gap: space.s }}>
            <Field label="HORAS" placeholder="0,0" value={hours} onChange={setHours} flex={1} inputKey={`h-${formKey}`} />
            <Field label="COMBUSTÍVEL" placeholder="0,00" value={fuel} onChange={setFuel} flex={1} inputKey={`f-${formKey}`} />
            <Field label="OUTROS" placeholder="0,00" value={other} onChange={setOther} flex={1} inputKey={`o-${formKey}`} />
          </View>

          <View
            layout={{ marginTop: space.xs, paddingVertical: space.m, alignItems: 'center', borderWidth: 1 }}
            style={{ background: color.primary, cornerRadius: radius.pill, borderColor: color.primary }}
            gestureRecognizers={[addGesture]}
          >
            <Text fontSize={16} fontWeight="bold" color={color.onPrimary} numberOfLines={1} iosRenderer="core-text">
              lançar
            </Text>
          </View>
          {message === null ? null : (
            <Text fontSize={type.label} color={color.primary} numberOfLines={1} iosRenderer="core-text">
              {message}
            </Text>
          )}
        </View>

        <View layout={{ flex: 1, gap: space.xs }}>
          <View layout={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text fontSize={type.micro} fontWeight="semibold" color={color.inkSoft} numberOfLines={1} iosRenderer="core-text">
              ÚLTIMOS LANÇAMENTOS
            </Text>
            <Text fontSize={type.micro} fontWeight="semibold" color={color.inkSoft} numberOfLines={1} iosRenderer="core-text">
              {today.length === 0 ? 'NADA HOJE' : `${today.length} HOJE`}
            </Text>
          </View>
          {recent.length === 0 ? (
            <View
              layout={{ padding: space.m, borderWidth: 1 }}
              style={{ background: color.surface, cornerRadius: radius.card, borderColor: color.line }}
            >
              <Text fontSize={type.label} color={color.inkSoft} numberOfLines={2}>
                o primeiro lançamento do dia aparece aqui
              </Text>
            </View>
          ) : (
            recent.map((shift) => (
              <View
                key={shift.id}
                layout={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: space.m, borderWidth: 1 }}
                style={{ background: color.surface, cornerRadius: radius.card, borderColor: color.line }}
              >
                <View> 
                  <Text fontSize={type.label} fontWeight="semibold" color={color.ink} numberOfLines={1} iosRenderer="core-text">
                    {time(shift.at)}
                  </Text>
                  <Text fontSize={type.micro} color={color.inkSoft} numberOfLines={1} iosRenderer="core-text">
                    {`${formatBRL(shift.grossCents)} · ${formatKm(shift.km)} km`}
                  </Text>
                </View>
                <View layout={{ alignItems: 'flex-end' }}>
                  <Text fontSize={type.body} fontWeight="bold" color={netCents(shift) >= 0 ? color.ink : color.primary} numberOfLines={1} iosRenderer="core-text">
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

        <View layout={{ height: 1 }} style={{ background: color.line }} />
        <View layout={{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: space.s }}>
          <Text fontSize={type.micro} fontWeight="semibold" color={color.inkSoft} numberOfLines={1} iosRenderer="core-text">
            {`7 DIAS · ${formatKm(week.km)} KM`}
          </Text>
          <Text fontSize={type.body} fontWeight="bold" color={color.ink} numberOfLines={1} iosRenderer="core-text">
            {formatBRL(week.netCents)}
          </Text>
        </View>
      </View>
    </View>
  )
}
